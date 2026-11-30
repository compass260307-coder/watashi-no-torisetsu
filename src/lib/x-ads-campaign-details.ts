import "server-only";

// X 広告のキャンペーンの「中身」を読む: 広告グループの数、出している投稿、投稿の本文と
// リンク (utm_campaign / utm_content)、年代・性別などの絞り込み。読むだけ。
// 統計 (15 分 250 回まで) とは別の枠の読み取り (キャンペーン・広告グループ・投稿) を使う。
import type { XAdsCredentials } from "./x-ads-oauth";
import { xAdsGet } from "./x-ads-api";

export interface XAdsCampaignDetails {
  lineItems: number | null;
  tweetIds: string[];
  tweetText: string | null;
  linkUrls: string[];
  utmCampaign: string | null;
  utmContent: string | null;
  /** { "AGE": ["AGE_18_TO_34"], "GENDER": ["Male"] } の形。 */
  targeting: Record<string, string[]>;
  /** 読めなかった部分 (どの段か + X の答え)。 */
  errors: string[];
  /** raw=true のとき、各段の応答 (確かめる入口のため)。 */
  raw?: Record<string, unknown>;
}

/** 1 回の問い合わせに入れられる ID の数 (広告グループ・投稿・カード)。 */
const MAX_IDS = 200;
/** 絞り込みを読む広告グループの数 (PULSE では広告グループごとの絞り込みは同じ)。 */
const TARGETING_SAMPLE = 3;
const TEXT_LIMIT = 280;

const URL_PATTERN = /https?:\/\/[^\s"'<>]+/g;

function describe(error: unknown): string {
  return (error instanceof Error ? error.message : "unknown").slice(0, 200);
}

/** リンクの utm_campaign / utm_content。最初に見つかったもの。 */
export function utmFromUrls(urls: string[]): {
  utmCampaign: string | null;
  utmContent: string | null;
} {
  let utmCampaign: string | null = null;
  let utmContent: string | null = null;
  for (const raw of urls) {
    try {
      const params = new URL(raw).searchParams;
      utmCampaign ??= params.get("utm_campaign");
      utmContent ??= params.get("utm_content");
    } catch {
      // URL として読めないものは飛ばす。
    }
  }
  return { utmCampaign, utmContent };
}

/** 値の中から、URL に見える文字を全部拾う (カードの形が種類ごとに違うため)。 */
function collectUrls(value: unknown, into: Set<string>, depth = 0): void {
  if (depth > 6 || value === null || value === undefined) return;
  if (typeof value === "string") {
    for (const match of value.match(URL_PATTERN) ?? []) into.add(match);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectUrls(item, into, depth + 1);
    return;
  }
  if (typeof value === "object") {
    for (const item of Object.values(value as Record<string, unknown>)) {
      collectUrls(item, into, depth + 1);
    }
  }
}

/** X の画像・自分のドメイン以外の短縮 URL などは残さない (リンク先の判別に要らないため)。 */
function isUsefulLink(url: string): boolean {
  try {
    const host = new URL(url).hostname;
    return !/(^|\.)(twimg\.com|t\.co)$/.test(host);
  } catch {
    return false;
  }
}

/**
 * 投稿の本文とリンク (投稿ごとに 1 回読めばよい部分)。1 回の取り込みの中で、同じ投稿を出している
 * キャンペーン (A/B/C、前の日のもの) どうしで使い回す。
 */
export interface XAdsPostLookup {
  tweetText: string | null;
  urls: string[];
  errors: string[];
}
export type XAdsPostCache = Map<string, XAdsPostLookup>;

export async function fetchXAdsCampaignDetails(
  accountId: string,
  campaignId: string,
  credentials: XAdsCredentials,
  { raw = false, postCache }: { raw?: boolean; postCache?: XAdsPostCache } = {},
): Promise<XAdsCampaignDetails> {
  const account = encodeURIComponent(accountId);
  const details: XAdsCampaignDetails = {
    lineItems: null,
    tweetIds: [],
    tweetText: null,
    linkUrls: [],
    utmCampaign: null,
    utmContent: null,
    targeting: {},
    errors: [],
    ...(raw ? { raw: {} } : {}),
  };
  const keep = (step: string, body: unknown) => {
    if (details.raw) details.raw[step] = body;
  };

  // 1. 広告グループ
  let lineItemIds: string[] = [];
  try {
    const body = await xAdsGet<{ data?: { id: string }[] }>(
      `/accounts/${account}/line_items`,
      { campaign_ids: campaignId, count: "1000", with_deleted: "true" },
      credentials,
    );
    keep("line_items", body);
    lineItemIds = (body.data ?? []).map((item) => item.id);
    details.lineItems = lineItemIds.length;
  } catch (error) {
    details.errors.push(`line_items: ${describe(error)}`);
    return details;
  }
  if (lineItemIds.length === 0) return details;

  // 2. 広告グループに入っている投稿
  try {
    const body = await xAdsGet<{ data?: { tweet_id?: string | number }[] }>(
      `/accounts/${account}/promoted_tweets`,
      {
        line_item_ids: lineItemIds.slice(0, MAX_IDS).join(","),
        count: "1000",
        with_deleted: "true",
      },
      credentials,
    );
    keep("promoted_tweets", body);
    details.tweetIds = [
      ...new Set(
        (body.data ?? [])
          .map((item) => (item.tweet_id === undefined ? "" : String(item.tweet_id)))
          .filter(Boolean),
      ),
    ];
  } catch (error) {
    details.errors.push(`promoted_tweets: ${describe(error)}`);
  }

  // 3. 絞り込み (先頭の数個の広告グループ)
  try {
    const body = await xAdsGet<{
      data?: {
        targeting_type?: string;
        targeting_value?: unknown;
        name?: string | null;
        deleted?: boolean;
      }[];
    }>(
      `/accounts/${account}/targeting_criteria`,
      { line_item_ids: lineItemIds.slice(0, TARGETING_SAMPLE).join(","), count: "1000" },
      credentials,
    );
    keep("targeting_criteria", body);
    const targeting: Record<string, Set<string>> = {};
    for (const item of body.data ?? []) {
      if (item.deleted || !item.targeting_type) continue;
      const value = item.name ?? String(item.targeting_value ?? "");
      if (!value) continue;
      (targeting[item.targeting_type] ??= new Set()).add(value);
    }
    details.targeting = Object.fromEntries(
      Object.entries(targeting).map(([type, values]) => [type, [...values].slice(0, 20)]),
    );
  } catch (error) {
    details.errors.push(`targeting_criteria: ${describe(error)}`);
  }

  if (details.tweetIds.length === 0) return details;

  const postKey = `${accountId}:${[...details.tweetIds].sort().join(",")}`;
  const cached = raw ? undefined : postCache?.get(postKey);
  if (cached) {
    details.tweetText = cached.tweetText;
    details.errors.push(...cached.errors);
    details.linkUrls = cached.urls;
    Object.assign(details, utmFromUrls(details.linkUrls));
    return details;
  }
  const errorsBeforePost = details.errors.length;

  // 4. 投稿の本文とリンク
  const urls = new Set<string>();
  const cardUris = new Set<string>();
  try {
    const body = await xAdsGet<{
      data?: {
        full_text?: string;
        card_uri?: string | null;
        entities?: { urls?: { expanded_url?: string }[] };
      }[];
    }>(
      `/accounts/${account}/tweets`,
      {
        tweet_type: "PUBLISHED",
        tweet_ids: details.tweetIds.slice(0, MAX_IDS).join(","),
        timeline_type: "ALL",
      },
      credentials,
    );
    keep("tweets", body);
    const texts: string[] = [];
    for (const tweet of body.data ?? []) {
      if (tweet.full_text) texts.push(tweet.full_text);
      for (const url of tweet.entities?.urls ?? []) {
        if (url.expanded_url) urls.add(url.expanded_url);
      }
      if (tweet.card_uri) cardUris.add(tweet.card_uri);
    }
    if (texts.length) details.tweetText = texts.join("\n---\n").slice(0, TEXT_LIMIT);
  } catch (error) {
    details.errors.push(`tweets: ${describe(error)}`);
  }

  // 5. カード (リンク先はカードの中にある)。cards/all で見つからないカードがあるため
  //    (2026-11-30 本番で空の応答を確認)、見つからなければ cards (古い形のカードも含む) でも引く。
  if (cardUris.size > 0) {
    const uris = [...cardUris].slice(0, MAX_IDS).join(",");
    const lookups: [string, string, Record<string, string>][] = [
      ["cards", `/accounts/${account}/cards/all`, { card_uris: uris, with_deleted: "true" }],
      [
        "cards_legacy",
        `/accounts/${account}/cards`,
        { card_uris: uris, include_legacy_cards: "true", with_deleted: "true" },
      ],
    ];
    for (const [step, path, query] of lookups) {
      try {
        const body = await xAdsGet<{ data?: unknown[] }>(path, query, credentials);
        keep(step, body);
        if ((body.data ?? []).length === 0) continue;
        collectUrls(body.data, urls);
        break;
      } catch (error) {
        details.errors.push(`${step}: ${describe(error)}`);
      }
    }
  }

  details.linkUrls = [...urls].filter(isUsefulLink).slice(0, 20);
  Object.assign(details, utmFromUrls(details.linkUrls));
  postCache?.set(postKey, {
    tweetText: details.tweetText,
    urls: details.linkUrls,
    errors: details.errors.slice(errorsBeforePost),
  });
  return details;
}
