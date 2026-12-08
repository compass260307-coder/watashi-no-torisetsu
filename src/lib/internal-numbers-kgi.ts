// KGI (診断 1 件あたりの利益と、その内訳)。目標は Soraness のゴール
// 「1人あたり利益を¥3にする」(2027-03-31 期日) とそのゴールツリーの値 (2026-12-06 決定)。
// 目標が変わったら、ここの数字だけを直す。
import type { NumbersDailyRow } from "./internal-numbers";

/**
 * 1 日の診断数の目標。2027 年 3 月の月間 150 万件を 31 日で割り、切り上げた値。
 */
export const KGI_DAILY_DIAGNOSES_TARGET = 48_388;

export type KgiKey = "profit" | "net" | "acquisition" | "server" | "ai" | "fee";

export interface KgiDefinition {
  key: KgiKey;
  label: string;
  target: number;
  /** 多いほど良い (利益・売上) か、少ないほど良い (費用) か。 */
  better: "higher" | "lower";
  hint: string;
}

export const KGI_DEFINITIONS: readonly KgiDefinition[] = [
  {
    key: "profit",
    label: "利益",
    target: 3,
    better: "higher",
    hint: "（純売上 − 決済手数料 − 広告費 − サーバー費 − AI費）÷ 診断数",
  },
  {
    key: "net",
    label: "売上",
    target: 7.9,
    better: "higher",
    hint: "純売上 ÷ 診断数",
  },
  {
    key: "acquisition",
    label: "獲得コスト",
    target: 4.4,
    better: "lower",
    hint: "広告費 ÷ 診断数（広告以外から来た人も分母に入れる）",
  },
  {
    key: "server",
    label: "サーバー費",
    target: 0.12,
    better: "lower",
    hint: "サーバー費 ÷ 診断数（Supabase の費用は入っていない）",
  },
  {
    key: "ai",
    label: "AI費",
    target: 0.05,
    better: "lower",
    hint: "AI費 ÷ 診断数",
  },
  {
    key: "fee",
    label: "決済手数料",
    target: 0.34,
    better: "lower",
    hint: "決済手数料 ÷ 診断数（目標は売上¥7.9の4.3%）",
  },
];

export const KGI_DAILY_KPI_TARGETS = {
  rate: { target: 0.01, better: "higher" },
  // 結果のアップグレード購入数 ÷ 買い切り購入数。
  upsell: { target: 0.1, better: "higher" },
  cpaAd: { target: 5.8, better: "lower" },
  adShare: { target: 0.76, better: "lower" },
} as const;

export const KGI_PROFIT_MILESTONES: readonly { month: string; target: number }[] = [
  { month: "2026-12", target: 1.81 },
  { month: "2027-01", target: 2.2 },
  { month: "2027-02", target: 2.6 },
  { month: "2027-03", target: 3.0 },
];

/** YYYY-MM または YYYY-MM-DD から、その月の利益の目安を返す。 */
export function kgiProfitMilestone(
  monthOrDay: string,
): { label: string; target: number } | null {
  const month = /^(\d{4}-\d{2})(?:-\d{2})?$/.exec(monthOrDay)?.[1];
  const milestone = KGI_PROFIT_MILESTONES.find((entry) => entry.month === month);
  return milestone
    ? { label: `${Number(milestone.month.slice(5))}月の目安`, target: milestone.target }
    : null;
}

/** 期間の合計。どれも円、診断数は件。 */
export interface KgiTotals {
  diagnoses: number;
  net: number;
  fee: number;
  server: number;
  ai: number;
  cost: number;
}

/** どの金額に推定 (配信計画・概算の単価) が含まれるか。 */
export interface KgiEstimates {
  cost: boolean;
  server: boolean;
  ai: boolean;
}

export type KgiValues = Record<KgiKey, number>;

/** 合計を、診断 1 件あたりにする。診断が 0 件なら null。 */
export function kgiPerDiagnosis(totals: KgiTotals): KgiValues | null {
  if (!(totals.diagnoses > 0)) return null;
  const per = (value: number) => value / totals.diagnoses;
  return {
    profit: per(
      totals.net - totals.fee - totals.server - totals.ai - totals.cost,
    ),
    net: per(totals.net),
    acquisition: per(totals.cost),
    server: per(totals.server),
    ai: per(totals.ai),
    fee: per(totals.fee),
  };
}

/** 目標に届いているか。 */
export function kgiMet(
  definition: Pick<KgiDefinition, "target" | "better">,
  value: number,
): boolean {
  return definition.better === "higher"
    ? value >= definition.target
    : value <= definition.target;
}

/** その値に推定が含まれるか。利益は、どれか 1 つでも推定なら推定。 */
export function kgiEstimated(key: KgiKey, estimates: KgiEstimates): boolean {
  switch (key) {
    case "profit":
      return estimates.cost || estimates.server || estimates.ai;
    case "acquisition":
      return estimates.cost;
    case "server":
      return estimates.server;
    case "ai":
      return estimates.ai;
    default:
      return false;
  }
}

/**
 * 月の推移の行を足して、KGI の元にする。利益が出せる日 (広告費が分かる日) だけを
 * 使う。分子と分母の日をそろえるため、診断数もその日の分だけを数える。
 */
export function kgiFromDailyRows(rows: NumbersDailyRow[]): {
  totals: KgiTotals;
  estimates: KgiEstimates;
  days: number;
} | null {
  const totals: KgiTotals = {
    diagnoses: 0,
    net: 0,
    fee: 0,
    server: 0,
    ai: 0,
    cost: 0,
  };
  const estimates: KgiEstimates = { cost: false, server: false, ai: false };
  let days = 0;
  for (const row of rows) {
    if (!row.amounts || !row.economics) continue;
    days += 1;
    totals.diagnoses += row.amounts.diagnoses;
    totals.net += row.amounts.net;
    totals.fee += row.economics.fee;
    totals.server += row.economics.server;
    totals.ai += row.economics.ai;
    totals.cost += row.economics.cost;
    if (row.costPlan > 0) estimates.cost = true;
    if (row.serverEstimated) estimates.server = true;
    if (row.aiEstimated) estimates.ai = true;
  }
  return days > 0 ? { totals, estimates, days } : null;
}

/**
 * 月の推移の、1 日あたりの診断数。途中の今日は数えず、終わった日だけで平均する
 * (途中の日を混ぜると、平均が低く出るため)。
 */
export function kgiDailyDiagnoses(
  rows: NumbersDailyRow[],
  today: string,
): { average: number; days: number } | null {
  let total = 0;
  let days = 0;
  for (const row of rows) {
    if (!row.amounts || row.day >= today) continue;
    total += row.amounts.diagnoses;
    days += 1;
  }
  return days > 0 ? { average: total / days, days } : null;
}
