// 社内向け数値画面の「広告」。X 広告の数字 (キャンペーン単位で保存したもの) と、サイトで数えた
// 診断・購入 (リンクの utm_campaign で突き合わせ) を、日 × アカウントでつないだもの。
// 画面 (NumbersAds) と API の両方から使う。
//
// 突き合わせの単位を「日 × アカウント」にしている理由: PULSE の入稿は 1 アカウント 1 日に
// 投稿 1 本・絞り込み 1 つで、キャンペーン A/B/C は予算を分けているだけ。リンクの utm は
// アカウントごとに同じなので、サイト側ではキャンペーン A/B/C を見分けられない。

import { ratio } from "./internal-numbers";

/** 1 回に出す日数の上限 (サイト側の数字を 1 日ずつ数えるため)。 */
export const ADS_MAX_DAYS = 14;
/** キャンペーン単位の数字がある最初の日 (2026-11-30 に 11/21 までさかのぼって取り込んだ)。 */
export const ADS_EARLIEST_DAY = "2026-11-21";

/** サイトで数えた、ある utm_campaign から来て診断した人たち。 */
export interface AdsSiteTotals {
  diagnosers: number;
  /** 完全版を買った人。 */
  purchasersFull: number;
  /** 純売上 (円)。 */
  net: number;
  /** 年代を答えた人と、そのうち 20 代。 */
  answered: number;
  twenties: number;
  /** 友達の回答を 1 件以上もらった人。 */
  friendOwners: number;
}

/** 日 × アカウント (× utm_campaign) の 1 行。 */
export interface AdsDayRow {
  day: string;
  accountId: string;
  accountName: string;
  /** キャンペーン名のアカウント記号 (SO・JW など)。 */
  code: string | null;
  /** 投稿のリンクの utm_campaign。読めていなければ null。 */
  utmCampaign: string | null;
  campaigns: { id: string; name: string }[];
  tweetIds: string[];
  tweetText: string | null;
  /** { "AGE": ["AGE_18_TO_34"], "GENDER": ["Male"] } の形。 */
  targeting: Record<string, string[]>;
  spend: number;
  impressions: number;
  /** すべてのクリック。 */
  clicks: number;
  /** リンクのクリック。 */
  linkClicks: number;
  /** X で数えた診断完了 (conversion_sign_ups)。見ただけの人も含む。 */
  xSignUps: number;
  /** そのうち、投稿を押した人 (post_engagement)。 */
  xSignUpsEngaged: number;
  /** X で数えた購入。アカウントをまたいで重複して数えられる。 */
  xPurchases: number;
  /** サイトで数えた数字。utm が読めていない行は null。 */
  site: AdsSiteTotals | null;
}

/** 広告のどの行にもつながらなかった、サイト側の X 広告の流入 (名前なしのリンクなど)。 */
export interface AdsUnmatchedSite extends AdsSiteTotals {
  day: string;
  campaign: string;
}

export interface AdsPayload {
  from: string;
  to: string;
  today: string;
  rows: AdsDayRow[];
  unmatched: AdsUnmatchedSite[];
}

/** 足し合わせに使う数字 (日の行・時間の升目で共通)。 */
export type AdsAmounts = Pick<
  AdsDayRow,
  | "spend"
  | "impressions"
  | "clicks"
  | "linkClicks"
  | "xSignUps"
  | "xSignUpsEngaged"
  | "xPurchases"
  | "site"
>;

/** アカウント 1 つの、日本時間の 日 × 時間 の升目。サイトの数字は診断を終えた時刻で数える。 */
export interface AdsHourCell extends AdsAmounts {
  day: string;
  hour: number;
}

/** アカウント詳細。 */
export interface AdsAccountPayload {
  from: string;
  to: string;
  today: string;
  account: {
    id: string;
    name: string;
    code: string | null;
    utmCampaigns: string[];
  };
  days: AdsDayRow[];
  hours: AdsHourCell[];
}

/** 足し合わせた数字 (期間・アカウントの合計)。 */
export interface AdsTotals {
  spend: number;
  impressions: number;
  clicks: number;
  linkClicks: number;
  xSignUps: number;
  xSignUpsEngaged: number;
  xPurchases: number;
  diagnosers: number;
  purchasersFull: number;
  net: number;
  answered: number;
  twenties: number;
  friendOwners: number;
  /** サイトの数字がつながっていない行の広告費 (CPA の分母から外す分)。 */
  spendWithoutSite: number;
}

export function emptyAdsTotals(): AdsTotals {
  return {
    spend: 0,
    impressions: 0,
    clicks: 0,
    linkClicks: 0,
    xSignUps: 0,
    xSignUpsEngaged: 0,
    xPurchases: 0,
    diagnosers: 0,
    purchasersFull: 0,
    net: 0,
    answered: 0,
    twenties: 0,
    friendOwners: 0,
    spendWithoutSite: 0,
  };
}

export function sumAdsRows(rows: AdsAmounts[]): AdsTotals {
  const total = emptyAdsTotals();
  for (const row of rows) {
    total.spend += row.spend;
    total.impressions += row.impressions;
    total.clicks += row.clicks;
    total.linkClicks += row.linkClicks;
    total.xSignUps += row.xSignUps;
    total.xSignUpsEngaged += row.xSignUpsEngaged;
    total.xPurchases += row.xPurchases;
    if (row.site) {
      total.diagnosers += row.site.diagnosers;
      total.purchasersFull += row.site.purchasersFull;
      total.net += row.site.net;
      total.answered += row.site.answered;
      total.twenties += row.site.twenties;
      total.friendOwners += row.site.friendOwners;
    } else {
      total.spendWithoutSite += row.spend;
    }
  }
  total.spend = Math.round(total.spend * 100) / 100;
  return total;
}

/** 割合・単価 (分母が 0 なら null)。 */
export function adsRates(total: AdsTotals) {
  const spendWithSite = total.spend - total.spendWithoutSite;
  const perPerson = ratio(total.net, total.diagnosers);
  const cpa = ratio(spendWithSite, total.diagnosers);
  return {
    /** 1,000 回表示あたりの広告費。 */
    cpm: total.impressions > 0 ? (total.spend / total.impressions) * 1000 : null,
    /** 表示に対するリンクのクリック。 */
    ctr: ratio(total.linkClicks, total.impressions),
    /** リンクのクリック 1 回あたりの広告費。 */
    cpc: ratio(total.spend, total.linkClicks),
    /** リンクのクリックに対する、サイトで数えた診断 (同じ人の再訪や数え方の違いで 100% を超えうる)。 */
    clickToDiagnosis: ratio(total.diagnosers, total.linkClicks),
    /** サイトで数えた診断 1 件あたりの広告費 (utm がつながった行だけ)。 */
    cpa,
    /** X で数えた診断完了 1 件あたりの広告費。 */
    xCpa: ratio(total.spend, total.xSignUps),
    purchaseRate: ratio(total.purchasersFull, total.diagnosers),
    perPerson,
    /** 1 人あたり売上 − CPA。 */
    margin: perPerson !== null && cpa !== null ? perPerson - cpa : null,
    twentiesShare: ratio(total.twenties, total.answered),
    /** 友達の回答を 1 件以上もらった人の割合。 */
    friendRate: ratio(total.friendOwners, total.diagnosers),
  };
}

/** 絞り込みの読みやすい表記。 */
export function targetingLabel(targeting: Record<string, string[]>): string {
  const parts: string[] = [];
  const age = targeting.AGE?.[0];
  if (age) {
    const match = /^AGE_(\d+)_TO_(\d+)$/.exec(age) ?? /^AGE_OVER_(\d+)$/.exec(age);
    parts.push(
      match ? (match[2] ? `${match[1]}〜${match[2]}歳` : `${match[1]}歳以上`) : age,
    );
  }
  const gender = targeting.GENDER?.[0];
  if (gender) {
    parts.push(
      /^(male|1)$/i.test(gender) ? "男性" : /^(female|2)$/i.test(gender) ? "女性" : gender,
    );
  }
  return parts.join("・") || "絞り込みなし";
}
