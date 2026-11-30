import "server-only";

// X Ads API から、直近の時間別の広告費を取って ad_spend_hourly に入れる。
// 広告費 (billed_charge_local_micro) は 3 日ほど見込みの値で、あとから少し動くので、
// 毎回「直近 N 日の 0 時から、いまの時間帯の手前まで」を取り直して上書きする。
// アカウント記号は、xlsx の取り込みと同じくキャンペーン名から決める。
import { unstable_cache } from "next/cache";

import { supabaseAdmin } from "./supabase-server";
import {
  fetchXAdsCampaignDetails,
  type XAdsCampaignDetails,
  type XAdsPostCache,
} from "./x-ads-campaign-details";
import {
  X_ADS_PLACEMENTS,
  XAdsApiError,
  fetchXAdsCampaignConversionsHourly,
  fetchXAdsCampaignsHourly,
  listXAdsAccounts,
  listXAdsActiveCampaigns,
  listXAdsCampaigns,
  xAdsCredentials,
  xAdsGet,
  type XAdsCampaignHourlyMetrics,
  type XAdsPlacement,
} from "./x-ads-api";
import { accountCodeFromCampaignNames } from "./x-ads-export";

const HOUR_MS = 3_600_000;
const JST_OFFSET_MS = 9 * HOUR_MS;

/** アカウントの記号と通貨 (キャンペーン名から決める)。1 日に 1 回だけ調べ直す。 */
interface XAdsAccountProfile {
  campaigns: number;
  code: string | null;
  currency: string | null;
}

/**
 * アカウントの記号と通貨を、キャンペーンの一覧から決める。記号と通貨は日々変わらないので、
 * 結果を 1 日覚えておき、毎時の取り込みでキャンペーンの一覧を取り直さない (X への問い合わせを
 * 減らすため。2026-11-24)。新しく作ったアカウントの記号は、最大 1 日遅れて分かる (取り込みは
 * 直近 3 日を取り直すので、その間の広告費も入る)。鍵は引数に入れない (覚えておく値の目印に
 * 引数が使われるため)。
 */
const xAdsAccountProfile = unstable_cache(
  async (accountId: string): Promise<XAdsAccountProfile> => {
    const credentials = xAdsCredentials();
    if (!credentials) throw new Error("missing_credentials");
    const campaigns = await listXAdsCampaigns(accountId, credentials);
    const currencies = new Set(
      campaigns.map((c) => c.currency).filter(Boolean) as string[],
    );
    return {
      campaigns: campaigns.length,
      code: accountCodeFromCampaignNames(campaigns.map((c) => c.name)),
      currency: currencies.size === 1 ? [...currencies][0] : null,
    };
  },
  ["x-ads-account-profile-v1"],
  { revalidate: 24 * 60 * 60 },
);

interface SpendRow {
  day: string;
  hour: number;
  spend: number;
  impressions: number;
  clicks: number;
  leads: number;
  purchases: number;
}

export interface XAdsSyncAccountReport {
  id: string;
  name: string;
  timezone: string;
  /** キャンペーン名から決めたアカウント記号。読み取れなければ null。 */
  code: string | null;
  currency: string | null;
  campaigns: number;
  /** 期間中に配信のあったキャンペーンの数。 */
  activeCampaigns: number;
  /** 取った期間の広告費の合計 (円)。 */
  spend: number;
  /** 保存しなかった理由。保存したら null。 */
  skipped: string | null;
}

export interface XAdsSyncReport {
  ok: boolean;
  dryRun: boolean;
  window: { from: string; to: string };
  accounts: XAdsSyncAccountReport[];
  /** 記号ごとに保存した行数。 */
  saved: Record<string, number>;
  /** キャンペーン単位の数字 (x_ad_campaign_hourly) を保存した行数 (アカウント ID ごと)。 */
  campaignRowsSaved: Record<string, number>;
  /** キャンペーンの中身 (投稿・リンク・絞り込み) を読んだ数。 */
  campaignDetailsFetched: number;
  /** キャンペーンごとの期間の合計 (確かめる入口で見るため。定期実行の応答には出さない)。 */
  campaigns: XAdsCampaignSummary[];
  errors: string[];
}

export interface XAdsCampaignSummary {
  accountId: string;
  code: string;
  campaignId: string;
  name: string;
  spend: number;
  impressions: number;
  clicks: number;
  urlClicks: number;
  /** X で数えたコンバージョンの、指標ごとの合計。 */
  conversions: Record<string, number>;
}

/** キャンペーン単位の 1 時間分 (x_ad_campaign_stats_replace に渡す形)。 */
interface CampaignRow {
  campaign_id: string;
  day: string;
  hour: number;
  spend: number;
  impressions: number;
  clicks: number;
  url_clicks: number;
  conversions: Record<string, number>;
}

/** 保存を待つ、1 アカウント分のキャンペーン単位の数字。 */
interface PendingCampaignStats {
  accountId: string;
  campaigns: {
    campaign_id: string;
    account_name: string;
    account_code: string | null;
    name: string;
  }[];
  rows: CampaignRow[];
}

/**
 * 1 回の取り込みで中身を読みに行くキャンペーンの数の上限。1 つにつき 3 回、投稿ごとに 2〜3 回
 * 問い合わせる (どれも統計とは別の、広い枠)。読み残しは次の回に回す。
 */
const CAMPAIGN_DETAILS_PER_RUN = 25;
/** 中身だけを読み直すとき (確かめる入口から) の 1 回の上限。 */
export const CAMPAIGN_DETAILS_MAX_PER_CALL = 100;
/** 中身を読み直す間隔 (PULSE では、前の日のキャンペーンに広告グループを足すことがある)。 */
const CAMPAIGN_DETAILS_REFRESH_MS = 24 * HOUR_MS;

/** UTC の時刻 → JST の日付と時。 */
function jstParts(utcMs: number): { day: string; hour: number } {
  const date = new Date(utcMs + JST_OFFSET_MS);
  return {
    day: date.toISOString().slice(0, 10),
    hour: date.getUTCHours(),
  };
}

/**
 * 取り直す期間。JST で days 日前の 0 時から、いまの時間帯の手前まで (いまの時間帯は
 * まだ途中で、配信計画からの推定のままにしておく)。
 */
export function xAdsSyncWindow(
  days: number,
  now = Date.now(),
): { from: number; to: number } {
  const to = Math.floor(now / HOUR_MS) * HOUR_MS;
  const todayStartJst =
    Math.floor((now + JST_OFFSET_MS) / (24 * HOUR_MS)) * 24 * HOUR_MS -
    JST_OFFSET_MS;
  return { from: todayStartJst - (days - 1) * 24 * HOUR_MS, to };
}

/** 1 回に取り直せる長さ (X の統計は 1 回の問い合わせで 7 日まで)。 */
export const X_ADS_MAX_WINDOW_DAYS = 7;

/**
 * さかのぼって取り込む期間。JST の fromDay の 0 時から、toDay の翌日 0 時まで
 * (日付は YYYY-MM-DD)。形・順番・長さ (7 日まで)・未来でないことを確かめ、
 * だめなら理由を返す。
 */
export function xAdsBackfillWindow(
  fromDay: string,
  toDay: string,
  now = Date.now(),
): { from: number; to: number } | { error: string } {
  const pattern = /^\d{4}-\d{2}-\d{2}$/;
  if (!pattern.test(fromDay) || !pattern.test(toDay)) return { error: "date_format" };
  const from = Date.parse(`${fromDay}T00:00:00+09:00`);
  const to = Date.parse(`${toDay}T00:00:00+09:00`) + 24 * HOUR_MS;
  if (Number.isNaN(from) || Number.isNaN(to)) return { error: "date_format" };
  if (new Date(from + JST_OFFSET_MS).toISOString().slice(0, 10) !== fromDay ||
      new Date(to - 24 * HOUR_MS + JST_OFFSET_MS).toISOString().slice(0, 10) !== toDay) {
    return { error: "date_format" };
  }
  if (to <= from) return { error: "from_after_to" };
  if (to - from > X_ADS_MAX_WINDOW_DAYS * 24 * HOUR_MS) return { error: "too_long" };
  // 今日の分は毎時の取り込みが受け持つ。終わった日だけにする。
  if (to > xAdsSyncWindow(1, now).from) return { error: "not_ended" };
  return { from, to };
}

export async function syncXAdsSpend({
  days = 3,
  dryRun = false,
  range,
}: {
  days?: number;
  dryRun?: boolean;
  /** さかのぼって取り込むときの期間 (xAdsBackfillWindow で作る)。無ければ直近 days 日。 */
  range?: { from: number; to: number };
} = {}): Promise<XAdsSyncReport> {
  const window =
    range ?? xAdsSyncWindow(Math.min(X_ADS_MAX_WINDOW_DAYS, Math.max(1, days)));
  const report: XAdsSyncReport = {
    ok: false,
    dryRun,
    window: {
      from: new Date(window.from).toISOString(),
      to: new Date(window.to).toISOString(),
    },
    accounts: [],
    saved: {},
    campaignRowsSaved: {},
    campaignDetailsFetched: 0,
    campaigns: [],
    errors: [],
  };
  const credentials = xAdsCredentials();
  if (!credentials) {
    report.errors.push("missing_credentials");
    return report;
  }
  if (window.to <= window.from) {
    report.ok = true;
    return report;
  }

  const { data: known, error: knownError } = await supabaseAdmin
    .from("ad_accounts")
    .select("code")
    .eq("medium", "x");
  if (knownError) {
    report.errors.push(`ad_accounts: ${knownError.code}`);
    return report;
  }
  const knownCodes = new Set((known ?? []).map((row) => row.code as string));

  let accounts;
  try {
    accounts = await listXAdsAccounts(credentials);
  } catch (error) {
    report.errors.push(describe(error));
    return report;
  }

  const hours = Math.round((window.to - window.from) / HOUR_MS);
  // 記号ごとに足し合わせる (同じ記号のアカウントが 2 つあっても 1 つにまとめる)。
  const byCode = new Map<string, SpendRow[]>();
  const pendingCampaigns: PendingCampaignStats[] = [];
  // API は「2026-11-21T15:00:00Z」の形 (正時、ミリ秒なし) を受け付ける。
  const start = new Date(window.from).toISOString().replace(".000Z", "Z");
  const end = new Date(window.to).toISOString().replace(".000Z", "Z");

  for (const account of accounts) {
    const entry: XAdsSyncAccountReport = {
      id: account.id,
      name: account.name,
      timezone: account.timezone,
      code: null,
      currency: null,
      campaigns: 0,
      activeCampaigns: 0,
      spend: 0,
      skipped: null,
    };
    report.accounts.push(entry);
    try {
      const profile = await xAdsAccountProfile(account.id);
      entry.campaigns = profile.campaigns;
      entry.code = profile.code;
      entry.currency = profile.currency;
      // 記号の無いアカウント (このサービスの広告でないもの) は、統計を問い合わせない。
      // 記号があって未登録のものは、取り漏れに気づけるよう金額までは調べる (保存はしない)。
      if (!entry.code) {
        entry.skipped = "code_not_found";
        continue;
      }

      const spendMicro = new Array<number>(hours).fill(0);
      const impressions = new Array<number>(hours).fill(0);
      const clicks = new Array<number>(hours).fill(0);
      // キャンペーンごとの値 (配信面を足し合わせたもの)。
      const byCampaign = new Map<string, XAdsCampaignHourlyMetrics>();
      const conversionsByCampaign = new Map<string, Record<string, number>[]>();
      // 期間中に配信のあったキャンペーンと、その配信面だけを問い合わせる。
      const active = await listXAdsActiveCampaigns(
        account.id,
        start,
        end,
        credentials,
      );
      entry.activeCampaigns = active.length;
      const placements = X_ADS_PLACEMENTS.filter((placement) =>
        active.some(
          (item) => !item.placements || item.placements.includes(placement),
        ),
      );
      for (const placement of placements) {
        const ids = active
          .filter(
            (item) => !item.placements || item.placements.includes(placement),
          )
          .map((item) => item.entity_id);
        try {
          const series = await fetchXAdsCampaignsHourly(
            account.id,
            ids,
            start,
            end,
            placement as XAdsPlacement,
            credentials,
          );
          for (let i = 0; i < hours; i += 1) {
            spendMicro[i] += series.spendMicro[i] ?? 0;
            impressions[i] += series.impressions[i] ?? 0;
            clicks[i] += series.clicks[i] ?? 0;
          }
          for (const [campaignId, own] of series.byCampaign) {
            const merged = byCampaign.get(campaignId);
            if (!merged) {
              byCampaign.set(campaignId, own);
              continue;
            }
            for (let i = 0; i < hours; i += 1) {
              merged.spendMicro[i] += own.spendMicro[i] ?? 0;
              merged.impressions[i] += own.impressions[i] ?? 0;
              merged.clicks[i] += own.clicks[i] ?? 0;
              merged.urlClicks[i] += own.urlClicks[i] ?? 0;
            }
          }
          // X で数えたコンバージョン。取れなくても広告費の保存は止めない。
          try {
            const conversions = await fetchXAdsCampaignConversionsHourly(
              account.id,
              ids,
              start,
              end,
              placement as XAdsPlacement,
              credentials,
            );
            for (const [campaignId, series] of conversions) {
              const merged = conversionsByCampaign.get(campaignId);
              if (!merged) {
                conversionsByCampaign.set(campaignId, series);
                continue;
              }
              series.forEach((hour, i) => {
                for (const [key, n] of Object.entries(hour)) {
                  merged[i][key] = (merged[i][key] ?? 0) + n;
                }
              });
            }
          } catch (error) {
            report.errors.push(
              `${account.id} ${placement} conversions: ${describe(error)}`,
            );
          }
        } catch (error) {
          // X Audience Platform に出していないアカウントでは、この配信面だけ断られる
          // ことがある。X 本体の分が取れていれば続ける。
          if (placement === "ALL_ON_TWITTER") throw error;
          report.errors.push(`${account.id} ${placement}: ${describe(error)}`);
        }
      }

      const rows: SpendRow[] = spendMicro.map((micro, i) => ({
        ...jstParts(window.from + i * HOUR_MS),
        spend: Math.round(micro / 10_000) / 100,
        impressions: impressions[i],
        clicks: clicks[i],
        leads: 0,
        purchases: 0,
      }));
      entry.spend = Math.round(rows.reduce((sum, row) => sum + row.spend, 0));

      if (!knownCodes.has(entry.code)) entry.skipped = "code_not_registered";
      else if (entry.currency !== "JPY") entry.skipped = "currency_not_jpy";
      if (entry.skipped) continue;

      pendingCampaigns.push(
        await campaignStatsForAccount(
          account,
          entry.code,
          byCampaign,
          conversionsByCampaign,
          window.from,
          hours,
          credentials,
          report,
        ),
      );

      const merged = byCode.get(entry.code);
      if (!merged) {
        byCode.set(entry.code, rows);
      } else {
        rows.forEach((row, i) => {
          merged[i].spend = Math.round((merged[i].spend + row.spend) * 100) / 100;
          merged[i].impressions += row.impressions;
          merged[i].clicks += row.clicks;
        });
      }
    } catch (error) {
      entry.skipped = "fetch_failed";
      report.errors.push(`${account.id}: ${describe(error)}`);
    }
  }

  // 保存する記号の広告費がすべて 0 円なら保存しない。読み取りの不具合で実績 0 円を
  // 書くと、配信計画の推定が消えて利益が大きく出てしまうため。
  const totalToSave = [...byCode.values()]
    .flat()
    .reduce((sum, row) => sum + row.spend, 0);
  if (byCode.size > 0 && totalToSave <= 0) {
    report.errors.push("all_zero_not_saved");
    return report;
  }

  if (!dryRun) {
    for (const [code, rows] of byCode) {
      const { data, error } = await supabaseAdmin.rpc("ad_spend_replace", {
        p_account: code,
        p_rows: rows,
      });
      if (error) report.errors.push(`save ${code}: ${error.code}`);
      else report.saved[code] = Number(data ?? 0);
    }
    await saveCampaignStats(pendingCampaigns, window, report);
    await refreshCampaignDetails(
      pendingCampaigns.map((p) => p.accountId),
      CAMPAIGN_DETAILS_PER_RUN,
      credentials,
      report,
    );
  }
  report.ok = report.accounts.some((a) => !a.skipped) || accounts.length === 0;
  return report;
}

/** JST の「YYYY-MM-DD HH:00:00」(タイムゾーンなしの時刻。保存の関数に渡す形)。 */
function jstTimestamp(utcMs: number): string {
  const { day, hour } = jstParts(utcMs);
  return `${day} ${String(hour).padStart(2, "0")}:00:00`;
}

/** 1 アカウント分の、キャンペーン単位の行を作る (0 だけの時間帯は作らない)。 */
async function campaignStatsForAccount(
  account: { id: string; name: string },
  code: string,
  byCampaign: Map<string, XAdsCampaignHourlyMetrics>,
  conversionsByCampaign: Map<string, Record<string, number>[]>,
  from: number,
  hours: number,
  credentials: NonNullable<ReturnType<typeof xAdsCredentials>>,
  report: XAdsSyncReport,
): Promise<PendingCampaignStats> {
  const ids = [...new Set([...byCampaign.keys(), ...conversionsByCampaign.keys()])];
  // キャンペーンの名前 (今日作ったものも分かるよう、毎回 ID で引く。読み取りの枠は広い)。
  const names = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 200) {
    try {
      const body = await xAdsGet<{ data?: { id: string; name: string }[] }>(
        `/accounts/${encodeURIComponent(account.id)}/campaigns`,
        {
          campaign_ids: ids.slice(i, i + 200).join(","),
          count: "1000",
          with_deleted: "true",
        },
        credentials,
      );
      for (const campaign of body.data ?? []) names.set(campaign.id, campaign.name);
    } catch (error) {
      report.errors.push(`${account.id} campaign names: ${describe(error)}`);
    }
  }

  const rows: CampaignRow[] = [];
  for (const campaignId of ids) {
    const series = byCampaign.get(campaignId);
    const conversions = conversionsByCampaign.get(campaignId);
    for (let i = 0; i < hours; i += 1) {
      const row: CampaignRow = {
        campaign_id: campaignId,
        ...jstParts(from + i * HOUR_MS),
        spend: Math.round((series?.spendMicro[i] ?? 0) / 10_000) / 100,
        impressions: series?.impressions[i] ?? 0,
        clicks: series?.clicks[i] ?? 0,
        url_clicks: series?.urlClicks[i] ?? 0,
        conversions: conversions?.[i] ?? {},
      };
      const empty =
        row.spend === 0 &&
        row.impressions === 0 &&
        row.clicks === 0 &&
        Object.keys(row.conversions).length === 0;
      if (!empty) rows.push(row);
    }
  }
  for (const campaignId of ids) {
    const own = rows.filter((row) => row.campaign_id === campaignId);
    const conversions: Record<string, number> = {};
    for (const row of own) {
      for (const [key, n] of Object.entries(row.conversions)) {
        conversions[key] = (conversions[key] ?? 0) + n;
      }
    }
    report.campaigns.push({
      accountId: account.id,
      code,
      campaignId,
      name: names.get(campaignId) ?? "",
      spend: Math.round(own.reduce((sum, row) => sum + row.spend, 0)),
      impressions: own.reduce((sum, row) => sum + row.impressions, 0),
      clicks: own.reduce((sum, row) => sum + row.clicks, 0),
      urlClicks: own.reduce((sum, row) => sum + row.url_clicks, 0),
      conversions,
    });
  }
  return {
    accountId: account.id,
    campaigns: ids.map((campaignId) => ({
      campaign_id: campaignId,
      account_name: account.name,
      account_code: code,
      name: names.get(campaignId) ?? "",
    })),
    rows,
  };
}

/** キャンペーン単位の数字を保存する。失敗しても、アカウント単位の広告費の保存には響かせない。 */
async function saveCampaignStats(
  pending: PendingCampaignStats[],
  window: { from: number; to: number },
  report: XAdsSyncReport,
): Promise<void> {
  for (const item of pending) {
    const { data, error } = await supabaseAdmin.rpc("x_ad_campaign_stats_replace", {
      p_account_id: item.accountId,
      p_campaigns: item.campaigns,
      p_rows: item.rows,
      p_from: jstTimestamp(window.from),
      p_to: jstTimestamp(window.to),
    });
    if (error) report.errors.push(`save campaigns ${item.accountId}: ${error.code}`);
    else report.campaignRowsSaved[item.accountId] = Number(data ?? 0);
  }
}

/**
 * 中身 (投稿・リンク・絞り込み) をまだ読んでいない、または読んでから時間がたった
 * キャンペーンを、上限の数だけ読みに行って保存する。読み残しは次の回。
 */
/**
 * 統計を取らずに、キャンペーンの中身 (投稿・リンク・絞り込み) だけを読み直す (確かめる入口から)。
 * 統計の枠 (15 分 250 回) を使わないので、まとめて埋めるのに使える。
 */
export async function refreshXAdsCampaignDetails(
  limit: number,
): Promise<{ fetched: number; errors: string[] }> {
  const credentials = xAdsCredentials();
  if (!credentials) return { fetched: 0, errors: ["missing_credentials"] };
  const report = { campaignDetailsFetched: 0, errors: [] as string[] };
  await refreshCampaignDetails(
    null,
    Math.max(1, Math.min(CAMPAIGN_DETAILS_MAX_PER_CALL, limit)),
    credentials,
    report,
  );
  return { fetched: report.campaignDetailsFetched, errors: report.errors };
}

async function refreshCampaignDetails(
  /** null なら、すべてのアカウント。 */
  accountIds: string[] | null,
  limit: number,
  credentials: NonNullable<ReturnType<typeof xAdsCredentials>>,
  report: Pick<XAdsSyncReport, "campaignDetailsFetched" | "errors">,
): Promise<void> {
  if (accountIds && accountIds.length === 0) return;
  const staleBefore = new Date(Date.now() - CAMPAIGN_DETAILS_REFRESH_MS).toISOString();
  // リンク (utm) が読めなかったものは 1 時間ごとに読み直す (読み方を直したときに早く埋まるよう)。
  const retryBefore = new Date(Date.now() - HOUR_MS).toISOString();
  let query = supabaseAdmin
    .from("x_ad_campaigns")
    .select("campaign_id, account_id, details_fetched_at");
  if (accountIds) query = query.in("account_id", accountIds);
  // 読む順: まだ読んでいないもの → 最近の取り込みで数字を保存したもの (updated_at は
  // 数字の保存のたびに進む。さかのぼって取り込んだ古いキャンペーンより、いま配信中のものを先に)。
  const { data, error } = await query
    .or(
      `details_fetched_at.is.null,details_fetched_at.lt.${staleBefore},` +
        `and(utm_campaign.is.null,details_fetched_at.lt.${retryBefore})`,
    )
    .order("details_fetched_at", { ascending: true, nullsFirst: true })
    .order("updated_at", { ascending: false })
    .limit(limit);
  if (error) {
    report.errors.push(`campaign details list: ${error.code}`);
    return;
  }
  const postCache: XAdsPostCache = new Map();
  for (const campaign of data ?? []) {
    let details: XAdsCampaignDetails;
    try {
      details = await fetchXAdsCampaignDetails(
        campaign.account_id as string,
        campaign.campaign_id as string,
        credentials,
        { postCache },
      );
    } catch (error) {
      report.errors.push(`campaign details ${campaign.campaign_id}: ${describe(error)}`);
      continue;
    }
    // 読み取りに失敗した段があるときは、前に読めた中身を空で上書きしない
    // (失敗の記録と、読んだ時刻だけを残す。リンクが無ければ 1 時間後に読み直す)。
    const update =
      details.errors.length > 0
        ? {
            details_errors: details.errors,
            details_fetched_at: new Date().toISOString(),
          }
        : {
            line_items: details.lineItems,
            tweet_ids: details.tweetIds,
            tweet_text: details.tweetText,
            link_urls: details.linkUrls,
            utm_campaign: details.utmCampaign,
            utm_content: details.utmContent,
            targeting: details.targeting,
            details_errors: details.errors,
            details_fetched_at: new Date().toISOString(),
          };
    const { error: saveError } = await supabaseAdmin
      .from("x_ad_campaigns")
      .update(update)
      .eq("campaign_id", campaign.campaign_id as string);
    if (saveError) {
      report.errors.push(`campaign details save ${campaign.campaign_id}: ${saveError.code}`);
    } else {
      report.campaignDetailsFetched += 1;
    }
  }
}

function describe(error: unknown): string {
  if (error instanceof XAdsApiError) {
    return `${error.status} ${error.detail}`.slice(0, 300);
  }
  return error instanceof Error ? error.message.slice(0, 300) : "unknown";
}
