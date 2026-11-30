import "server-only";

// 「広告」の数字を組み立てる (読むだけ)。
//   * X 側: x_ad_campaign_hourly + x_ad_campaigns (毎時の取り込みが保存)
//   * サイト側: 属性の関数 (internal_numbers_demographics) を 1 日ずつ呼び、X 広告から来た人を
//     キャンペーン (utm_campaign) ごとに足す。属性ページと同じ数え方になる。
import type { DemographicsCell } from "./internal-numbers-demographics";
import type {
  AdsAccountPayload,
  AdsDayRow,
  AdsHourCell,
  AdsPayload,
  AdsSiteTotals,
  AdsUnmatchedSite,
} from "./internal-numbers-ads";
import { shiftNumbersDay } from "./internal-numbers";
import { supabaseAdmin } from "./supabase-server";

const PAGE = 1000;
/** サイト側の数字を同時に数える日数 (DB に負荷をかけすぎないため)。 */
const SITE_CONCURRENCY = 4;

interface HourlyRow {
  campaign_id: string;
  day: string;
  spend_jpy: number | string;
  impressions: number;
  clicks: number;
  url_clicks: number;
  conversions: Record<string, number> | null;
}

interface CampaignRow {
  campaign_id: string;
  account_id: string;
  account_name: string | null;
  account_code: string | null;
  name: string;
  tweet_ids: string[] | null;
  tweet_text: string | null;
  utm_campaign: string | null;
  targeting: Record<string, string[]> | null;
}

export class AdsReadError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

function days(from: string, to: string): string[] {
  const list: string[] = [];
  for (let day = from; day <= to; day = shiftNumbersDay(day, 1)) list.push(day);
  return list;
}

interface HourlyRowWithHour extends HourlyRow {
  hour: number;
}

async function readHourly(
  from: string,
  to: string,
  campaignIds?: string[],
): Promise<HourlyRowWithHour[]> {
  const rows: HourlyRowWithHour[] = [];
  for (let offset = 0; ; offset += PAGE) {
    let query = supabaseAdmin
      .from("x_ad_campaign_hourly")
      .select("campaign_id, day, hour, spend_jpy, impressions, clicks, url_clicks, conversions")
      .gte("day", from)
      .lte("day", to);
    if (campaignIds) query = query.in("campaign_id", campaignIds);
    const { data, error } = await query
      .order("campaign_id")
      .order("day")
      .order("hour")
      .range(offset, offset + PAGE - 1);
    if (error) throw new AdsReadError(`hourly:${error.code}`);
    rows.push(...((data ?? []) as HourlyRowWithHour[]));
    if (!data || data.length < PAGE) return rows;
  }
}

async function readCampaigns(ids: string[]): Promise<Map<string, CampaignRow>> {
  const map = new Map<string, CampaignRow>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await supabaseAdmin
      .from("x_ad_campaigns")
      .select(
        "campaign_id, account_id, account_name, account_code, name, tweet_ids, tweet_text, utm_campaign, targeting",
      )
      .in("campaign_id", ids.slice(i, i + 200));
    if (error) throw new AdsReadError(`campaigns:${error.code}`);
    for (const row of (data ?? []) as CampaignRow[]) map.set(row.campaign_id, row);
  }
  return map;
}

const emptySite = (): AdsSiteTotals => ({
  diagnosers: 0,
  purchasersFull: 0,
  net: 0,
  answered: 0,
  twenties: 0,
  friendOwners: 0,
});

/** 1 日分の、X 広告から来て診断した人を utm_campaign ごとに足したもの。 */
async function readSiteDay(day: string): Promise<Map<string, AdsSiteTotals>> {
  const { data, error } = await supabaseAdmin.rpc("internal_numbers_demographics", {
    p_from: day,
    p_to: day,
    p_locale: "ja",
  });
  if (error) throw new AdsReadError(`site:${error.code}`);
  const cells = ((data as { cells?: DemographicsCell[] } | null)?.cells ?? []).filter(
    (cell) => cell.source === "x",
  );
  const map = new Map<string, AdsSiteTotals>();
  for (const cell of cells) {
    const totals = map.get(cell.campaign) ?? emptySite();
    totals.diagnosers += cell.diagnosers;
    totals.purchasersFull += cell.purchasers_full;
    totals.net += Number(cell.net) || 0;
    totals.friendOwners += Number(cell.friend_owners) || 0;
    if (cell.age) totals.answered += cell.diagnosers;
    if (cell.age === "20s_early" || cell.age === "20s_late") {
      totals.twenties += cell.diagnosers;
    }
    map.set(cell.campaign, totals);
  }
  return map;
}

async function readSite(list: string[]): Promise<Map<string, Map<string, AdsSiteTotals>>> {
  const result = new Map<string, Map<string, AdsSiteTotals>>();
  for (let i = 0; i < list.length; i += SITE_CONCURRENCY) {
    const chunk = list.slice(i, i + SITE_CONCURRENCY);
    const maps = await Promise.all(chunk.map((day) => readSiteDay(day)));
    chunk.forEach((day, index) => result.set(day, maps[index]));
  }
  return result;
}

const num = (value: unknown) => Number(value ?? 0) || 0;

export async function readAds(from: string, to: string, today: string): Promise<AdsPayload> {
  const [hourly, site] = await Promise.all([readHourly(from, to), readSite(days(from, to))]);
  const campaigns = await readCampaigns([...new Set(hourly.map((row) => row.campaign_id))]);

  // 日 × アカウント × utm_campaign で足す。
  const rows = new Map<string, AdsDayRow>();
  for (const hour of hourly) {
    const campaign = campaigns.get(hour.campaign_id);
    const accountId = campaign?.account_id ?? "";
    const utm = campaign?.utm_campaign?.trim().toLowerCase() || null;
    const key = `${hour.day}|${accountId}|${utm ?? ""}`;
    let row = rows.get(key);
    if (!row) {
      row = {
        day: hour.day,
        accountId,
        accountName: campaign?.account_name ?? "",
        code: campaign?.account_code ?? null,
        utmCampaign: utm,
        campaigns: [],
        tweetIds: [],
        tweetText: null,
        targeting: {},
        spend: 0,
        impressions: 0,
        clicks: 0,
        linkClicks: 0,
        xSignUps: 0,
        xSignUpsEngaged: 0,
        xPurchases: 0,
        site: null,
      };
      rows.set(key, row);
    }
    if (campaign && !row.campaigns.some((c) => c.id === campaign.campaign_id)) {
      row.campaigns.push({ id: campaign.campaign_id, name: campaign.name });
      for (const id of campaign.tweet_ids ?? []) {
        if (!row.tweetIds.includes(id)) row.tweetIds.push(id);
      }
      row.tweetText ??= campaign.tweet_text;
      for (const [type, values] of Object.entries(campaign.targeting ?? {})) {
        const merged = new Set([...(row.targeting[type] ?? []), ...values]);
        row.targeting[type] = [...merged];
      }
    }
    const conversions = hour.conversions ?? {};
    row.spend += num(hour.spend_jpy);
    row.impressions += num(hour.impressions);
    row.clicks += num(hour.clicks);
    row.linkClicks += num(hour.url_clicks);
    row.xSignUps += num(conversions["conversion_sign_ups.metric"]);
    row.xSignUpsEngaged += num(conversions["conversion_sign_ups.post_engagement"]);
    row.xPurchases += num(conversions["conversion_purchases.metric"]);
  }

  // サイト側をつなぐ。同じ日に同じ utm の行が 2 つあれば (アカウントが違うなど)、最初の行にだけ付ける。
  const used = new Set<string>();
  const list = [...rows.values()].sort(
    (a, b) => b.day.localeCompare(a.day) || b.spend - a.spend,
  );
  for (const row of list) {
    row.spend = Math.round(row.spend * 100) / 100;
    if (!row.utmCampaign) continue;
    const key = `${row.day}|${row.utmCampaign}`;
    if (used.has(key)) continue;
    row.site = site.get(row.day)?.get(row.utmCampaign) ?? emptySite();
    used.add(key);
  }

  const unmatched: AdsUnmatchedSite[] = [];
  for (const [day, map] of site) {
    for (const [campaign, totals] of map) {
      if (!used.has(`${day}|${campaign}`)) unmatched.push({ day, campaign, ...totals });
    }
  }
  unmatched.sort((a, b) => b.day.localeCompare(a.day) || b.diagnosers - a.diagnosers);

  return { from, to, today, rows: list, unmatched };
}

interface SiteHourCell {
  day: string;
  hour: number;
  campaign: string;
  diagnosers: number;
  purchasers_full: number;
  net: number;
  friend_owners: number;
  answered: number;
  twenties: number;
}

/** アカウント 1 つの、日別の行と、日 × 時間の升目。 */
export async function readAdsAccount(
  accountId: string,
  from: string,
  to: string,
  today: string,
): Promise<AdsAccountPayload | null> {
  const { data: campaignData, error: campaignError } = await supabaseAdmin
    .from("x_ad_campaigns")
    .select("campaign_id, account_name, account_code, utm_campaign")
    .eq("account_id", accountId);
  if (campaignError) throw new AdsReadError(`campaigns:${campaignError.code}`);
  const campaigns = (campaignData ?? []) as Pick<
    CampaignRow,
    "campaign_id" | "account_name" | "account_code" | "utm_campaign"
  >[];
  if (campaigns.length === 0) return null;

  const all = await readAds(from, to, today);
  const days = all.rows.filter((row) => row.accountId === accountId);
  // 期間中にサイトとつながった utm (無ければ、保存しているキャンペーンの utm)。
  const utms = [
    ...new Set(
      (days.some((row) => row.utmCampaign)
        ? days.map((row) => row.utmCampaign)
        : campaigns.map((c) => c.utm_campaign?.trim().toLowerCase() || null)
      ).filter((utm): utm is string => Boolean(utm)),
    ),
  ];

  const [hourly, siteHours] = await Promise.all([
    readHourly(
      from,
      to,
      campaigns.map((c) => c.campaign_id),
    ),
    Promise.all(
      utms.map(async (utm) => {
        const { data, error } = await supabaseAdmin.rpc(
          "internal_numbers_ads_site_hourly",
          { p_from: from, p_to: to, p_campaign: utm },
        );
        if (error) throw new AdsReadError(`site_hourly:${error.code}`);
        return ((data as { cells?: SiteHourCell[] } | null)?.cells ?? []);
      }),
    ),
  ]);

  const cells = new Map<string, AdsHourCell>();
  const cellFor = (day: string, hour: number) => {
    const key = `${day}|${hour}`;
    let cell = cells.get(key);
    if (!cell) {
      cell = {
        day,
        hour,
        spend: 0,
        impressions: 0,
        clicks: 0,
        linkClicks: 0,
        xSignUps: 0,
        xSignUpsEngaged: 0,
        xPurchases: 0,
        site: null,
      };
      cells.set(key, cell);
    }
    return cell;
  };
  for (const row of hourly) {
    const cell = cellFor(row.day, row.hour);
    const conversions = row.conversions ?? {};
    cell.spend += num(row.spend_jpy);
    cell.impressions += num(row.impressions);
    cell.clicks += num(row.clicks);
    cell.linkClicks += num(row.url_clicks);
    cell.xSignUps += num(conversions["conversion_sign_ups.metric"]);
    cell.xSignUpsEngaged += num(conversions["conversion_sign_ups.post_engagement"]);
    cell.xPurchases += num(conversions["conversion_purchases.metric"]);
  }
  for (const site of siteHours.flat()) {
    const cell = cellFor(site.day, site.hour);
    const totals = cell.site ?? emptySite();
    totals.diagnosers += Number(site.diagnosers) || 0;
    totals.purchasersFull += Number(site.purchasers_full) || 0;
    totals.net += Number(site.net) || 0;
    totals.friendOwners += Number(site.friend_owners) || 0;
    totals.answered += Number(site.answered) || 0;
    totals.twenties += Number(site.twenties) || 0;
    cell.site = totals;
  }
  // 広告費があってサイトの数字が 0 の時間も、CPA の分母に入るよう 0 の升を付ける
  // (utm がつながっているアカウントだけ)。
  if (utms.length > 0) {
    for (const cell of cells.values()) cell.site ??= emptySite();
  }

  const first = campaigns[0];
  return {
    from,
    to,
    today,
    account: {
      id: accountId,
      name: days[0]?.accountName || first.account_name || "",
      code: days[0]?.code ?? first.account_code ?? null,
      utmCampaigns: utms,
    },
    days,
    hours: [...cells.values()].sort(
      (a, b) => a.day.localeCompare(b.day) || a.hour - b.hour,
    ),
  };
}
