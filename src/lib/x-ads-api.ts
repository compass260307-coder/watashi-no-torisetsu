import "server-only";

// X Ads API (https://ads-api.x.com) の読み取りだけを行う。認証は OAuth 1.0a
// (アプリのコンシューマーキー + 広告アカウントを見られる人のアクセストークン)。
// 鍵は Vercel の環境変数にだけ置き、ログや応答には出さない。
import { oauthHeader, type XAdsCredentials } from "./x-ads-oauth";

const API_BASE = "https://ads-api.x.com/12";

/** 環境変数から鍵を読む。1 つでも欠けていれば null。 */
export function xAdsCredentials(): XAdsCredentials | null {
  const consumerKey = process.env.X_ADS_CONSUMER_KEY?.trim();
  const consumerSecret = process.env.X_ADS_CONSUMER_SECRET?.trim();
  const accessToken = process.env.X_ADS_ACCESS_TOKEN?.trim();
  const accessTokenSecret = process.env.X_ADS_ACCESS_TOKEN_SECRET?.trim();
  if (!consumerKey || !consumerSecret || !accessToken || !accessTokenSecret) {
    return null;
  }
  return { consumerKey, consumerSecret, accessToken, accessTokenSecret };
}

export class XAdsApiError extends Error {
  readonly status: number;
  readonly path: string;
  readonly detail: string;
  constructor(status: number, path: string, detail: string) {
    super(`X Ads API ${status} ${path}: ${detail}`);
    this.status = status;
    this.path = path;
    this.detail = detail;
  }
}

export async function xAdsGet<T>(
  path: string,
  query: Record<string, string>,
  credentials: XAdsCredentials,
): Promise<T> {
  const url = `${API_BASE}${path}`;
  const search = new URLSearchParams(query).toString();
  const response = await fetch(search ? `${url}?${search}` : url, {
    headers: { Authorization: oauthHeader(url, query, credentials) },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    // 応答の本文はエラーの種類だけを残す (鍵は含まれない)。
    const body = await response.text().catch(() => "");
    let detail = body.slice(0, 300);
    try {
      const parsed = JSON.parse(body) as {
        errors?: { code?: string; message?: string }[];
      };
      if (parsed.errors?.length) {
        detail = parsed.errors
          .map((e) => `${e.code ?? ""} ${e.message ?? ""}`.trim())
          .join("; ");
      }
    } catch {
      // 本文が JSON でなければ、そのまま (先頭だけ) 使う。
    }
    throw new XAdsApiError(response.status, path, detail);
  }
  return (await response.json()) as T;
}

export interface XAdsAccount {
  id: string;
  name: string;
  timezone: string;
  approval_status?: string;
  deleted?: boolean;
}

/** このアクセストークンで見られる広告アカウントの一覧。 */
export async function listXAdsAccounts(
  credentials: XAdsCredentials,
): Promise<XAdsAccount[]> {
  const accounts: XAdsAccount[] = [];
  let cursor: string | null = null;
  do {
    const page: { data: XAdsAccount[]; next_cursor?: string | null } =
      await xAdsGet(
        "/accounts",
        { count: "1000", ...(cursor ? { cursor } : {}) },
        credentials,
      );
    accounts.push(...page.data);
    cursor = page.next_cursor ?? null;
  } while (cursor);
  return accounts.filter((account) => !account.deleted);
}

export interface XAdsCampaign {
  id: string;
  name: string;
  currency?: string;
  deleted?: boolean;
}

/** アカウントのキャンペーン (消したものも含む。過去の広告費の持ち主を判別するため)。 */
export async function listXAdsCampaigns(
  accountId: string,
  credentials: XAdsCredentials,
): Promise<XAdsCampaign[]> {
  const campaigns: XAdsCampaign[] = [];
  let cursor: string | null = null;
  do {
    const page: { data: XAdsCampaign[]; next_cursor?: string | null } =
      await xAdsGet(
        `/accounts/${encodeURIComponent(accountId)}/campaigns`,
        {
          count: "1000",
          with_deleted: "true",
          ...(cursor ? { cursor } : {}),
        },
        credentials,
      );
    campaigns.push(...page.data);
    cursor = page.next_cursor ?? null;
  } while (cursor);
  return campaigns;
}

/** 配信面。X と X Audience Platform の両方に出る広告は、配信面ごとに別に問い合わせる。 */
export const X_ADS_PLACEMENTS = ["ALL_ON_TWITTER", "PUBLISHER_NETWORK"] as const;
export type XAdsPlacement = (typeof X_ADS_PLACEMENTS)[number];

export interface XAdsActiveEntity {
  entity_id: string;
  placements?: string[];
}

/**
 * 期間中に配信のあったキャンペーン。統計はこの分だけ問い合わせる (アカウントには数百の
 * キャンペーンがあり、全部を問い合わせると利用回数の上限に近づくため)。
 */
export async function listXAdsActiveCampaigns(
  accountId: string,
  start: string,
  end: string,
  credentials: XAdsCredentials,
): Promise<XAdsActiveEntity[]> {
  const body: { data?: XAdsActiveEntity[] } = await xAdsGet(
    `/stats/accounts/${encodeURIComponent(accountId)}/active_entities`,
    { entity: "CAMPAIGN", start_time: start, end_time: end },
    credentials,
  );
  return body.data ?? [];
}

export interface XAdsHourlyMetrics {
  /** 1 時間ごとの値。先頭が start の時間帯。 */
  spendMicro: number[];
  impressions: number[];
  clicks: number[];
}

export interface XAdsCampaignHourlyMetrics extends XAdsHourlyMetrics {
  /** リンクのクリック (X の応答では link_clicks。2026-11-30 本番の応答で確認)。 */
  urlClicks: number[];
}

type MetricSeries = (number | null)[] | null | undefined;

/** 1 回の統計の問い合わせに入れられるキャンペーンの数。 */
export const X_ADS_MAX_ENTITY_IDS = 20;

function emptyCampaignSeries(length: number): XAdsCampaignHourlyMetrics {
  return {
    spendMicro: new Array<number>(length).fill(0),
    impressions: new Array<number>(length).fill(0),
    clicks: new Array<number>(length).fill(0),
    urlClicks: new Array<number>(length).fill(0),
  };
}

const at = (series: MetricSeries, h: number) => Number(series?.[h] ?? 0) || 0;

/**
 * キャンペーンの、時間別の広告費・表示回数・クリック数 (同期の統計)。全体の合計 (total) と、
 * キャンペーンごとの値 (byCampaign) の両方を返す。アカウント全体 (entity=ACCOUNT) では
 * 広告費が返ってこないため、キャンペーン単位で取る (2026-11-24 本番の応答で確認)。
 * start・end は正時、期間は 7 日まで。
 */
export async function fetchXAdsCampaignsHourly(
  accountId: string,
  campaignIds: string[],
  start: string,
  end: string,
  placement: XAdsPlacement,
  credentials: XAdsCredentials,
): Promise<
  XAdsHourlyMetrics & { byCampaign: Map<string, XAdsCampaignHourlyMetrics> }
> {
  const length = Math.round((Date.parse(end) - Date.parse(start)) / 3_600_000);
  const total: XAdsHourlyMetrics = {
    spendMicro: new Array<number>(length).fill(0),
    impressions: new Array<number>(length).fill(0),
    clicks: new Array<number>(length).fill(0),
  };
  const byCampaign = new Map<string, XAdsCampaignHourlyMetrics>();
  for (let i = 0; i < campaignIds.length; i += X_ADS_MAX_ENTITY_IDS) {
    const ids = campaignIds.slice(i, i + X_ADS_MAX_ENTITY_IDS);
    const body: {
      data?: {
        id?: string;
        id_data?: {
          metrics?: {
            billed_charge_local_micro?: MetricSeries;
            impressions?: MetricSeries;
            clicks?: MetricSeries;
            link_clicks?: MetricSeries;
          };
        }[];
      }[];
    } = await xAdsGet(
      `/stats/accounts/${encodeURIComponent(accountId)}`,
      {
        entity: "CAMPAIGN",
        entity_ids: ids.join(","),
        start_time: start,
        end_time: end,
        granularity: "HOUR",
        metric_groups: "BILLING,ENGAGEMENT",
        placement,
      },
      credentials,
    );
    for (const entity of body.data ?? []) {
      const own = entity.id ? emptyCampaignSeries(length) : null;
      for (const segment of entity.id_data ?? []) {
        const metrics = segment.metrics ?? {};
        for (let h = 0; h < length; h += 1) {
          const spend = at(metrics.billed_charge_local_micro, h);
          const impressions = at(metrics.impressions, h);
          const clicks = at(metrics.clicks, h);
          total.spendMicro[h] += spend;
          total.impressions[h] += impressions;
          total.clicks[h] += clicks;
          if (own) {
            own.spendMicro[h] += spend;
            own.impressions[h] += impressions;
            own.clicks[h] += clicks;
            own.urlClicks[h] += at(metrics.link_clicks, h);
          }
        }
      }
      if (own && entity.id) byCampaign.set(entity.id, own);
    }
  }
  return { ...total, byCampaign };
}

/**
 * キャンペーンごとの、時間別の X で数えたコンバージョン (WEB_CONVERSION)。
 * 指標は { conversion_custom: { post_engagement: [...], post_view: [...] }, ... } の形で
 * 返るので、「指標.内訳」ごとに 1 時間ずつの数を返す (0 のものは入れない)。
 * どの指標が診断完了に当たるかは、ドキュメントに書かれていないため、保存してから見て決める。
 */
export async function fetchXAdsCampaignConversionsHourly(
  accountId: string,
  campaignIds: string[],
  start: string,
  end: string,
  placement: XAdsPlacement,
  credentials: XAdsCredentials,
): Promise<Map<string, Record<string, number>[]>> {
  const length = Math.round((Date.parse(end) - Date.parse(start)) / 3_600_000);
  const result = new Map<string, Record<string, number>[]>();
  for (let i = 0; i < campaignIds.length; i += X_ADS_MAX_ENTITY_IDS) {
    const ids = campaignIds.slice(i, i + X_ADS_MAX_ENTITY_IDS);
    const body: {
      data?: {
        id?: string;
        id_data?: { metrics?: Record<string, unknown> }[];
      }[];
    } = await xAdsGet(
      `/stats/accounts/${encodeURIComponent(accountId)}`,
      {
        entity: "CAMPAIGN",
        entity_ids: ids.join(","),
        start_time: start,
        end_time: end,
        granularity: "HOUR",
        metric_groups: "WEB_CONVERSION",
        placement,
      },
      credentials,
    );
    for (const entity of body.data ?? []) {
      if (!entity.id) continue;
      const hours = Array.from({ length }, () => ({}) as Record<string, number>);
      for (const segment of entity.id_data ?? []) {
        for (const [metric, value] of Object.entries(segment.metrics ?? {})) {
          // 指標が配列なら内訳なし、オブジェクトなら内訳ごとの配列。
          const parts: [string, unknown][] = Array.isArray(value)
            ? [[metric, value]]
            : value && typeof value === "object"
              ? Object.entries(value).map(([k, v]) => [`${metric}.${k}`, v])
              : [];
          for (const [key, series] of parts) {
            if (!Array.isArray(series)) continue;
            for (let h = 0; h < length; h += 1) {
              const n = Number(series[h] ?? 0) || 0;
              if (n !== 0) hours[h][key] = (hours[h][key] ?? 0) + n;
            }
          }
        }
      }
      result.set(entity.id, hours);
    }
  }
  return result;
}
