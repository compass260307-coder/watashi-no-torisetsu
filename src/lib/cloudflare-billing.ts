import "server-only";

// Cloudflare の利用料の入口 (GET /accounts/{id}/billable-usage) を読むだけ。応答は FOCUS 形式の
// 行の配列で、1 日単位 (UTC の 0 時区切り = 日本時間の 9 時区切り)・米ドル・サービスごと
// (Workers のリクエスト、CPU 時間、R2、画像変換、ブラウザなど)。
//
// * 入るのは無料枠を超えた従量の分だけ。Workers Paid の月額 (基本料) は入らないので、
//   画面に出すときに日割りで足す (src/lib/internal-numbers-server-costs.ts)。
// * 入口は Cloudflare の文書で「Alpha」とされている。形が変わったら保存しない (実額を消さない)。
// * 鍵は Cloudflare の secret にだけ置き、ログや応答には出さない。

const API_BASE = "https://api.cloudflare.com/client/v4";

export interface CloudflareBillingConfig {
  /** 「Billing: Read」だけを持つ、アカウントの API トークン。 */
  token: string;
  accountId: string;
}

/** 環境変数から鍵とアカウントを読む。どちらかが欠けていれば null。 */
export function cloudflareBillingConfig(): CloudflareBillingConfig | null {
  const token = process.env.CLOUDFLARE_BILLING_TOKEN?.trim();
  const accountId = process.env.CLOUDFLARE_BILLING_ACCOUNT_ID?.trim();
  return token && accountId && /^[0-9a-f]{32}$/.test(accountId)
    ? { token, accountId }
    : null;
}

export class CloudflareBillingError extends Error {
  readonly status: number;
  readonly detail: string;
  constructor(status: number, detail: string) {
    super(`Cloudflare billing ${status}: ${detail}`);
    this.status = status;
    this.detail = detail;
  }
}

/** 日 × サービスの合計 (米ドル)。 */
export interface CloudflareCostCell {
  /** 課金期間の開始日 (UTC)。 */
  day: string;
  /** サービスの系統 (ServiceFamilyName。無ければ ServiceName)。 */
  project: string;
  effective: number;
  billed: number;
  charges: number;
}

export interface CloudflareCharges {
  cells: CloudflareCostCell[];
  rows: number;
  invalid: number;
  /** 応答の形を確かめるための控え。金額は入れない。 */
  shape: {
    currencies: string[];
    categories: string[];
    periodStartTimes: string[];
    periodHours: number[];
  };
}

interface UsageRecord {
  BilledCost?: unknown;
  EffectiveCost?: unknown;
  BillingCurrency?: unknown;
  BillingPeriodStart?: unknown;
  ChargeCategory?: unknown;
  ChargePeriodStart?: unknown;
  ChargePeriodEnd?: unknown;
  ServiceFamilyName?: unknown;
  ServiceName?: unknown;
}

const amount = (value: unknown): number | null => {
  const parsed = typeof value === "string" ? Number(value) : value;
  return typeof parsed === "number" && Number.isFinite(parsed) ? parsed : null;
};

const text = (value: unknown): string | null =>
  typeof value === "string" && value.trim() !== ""
    ? value.trim().slice(0, 120)
    : null;

async function fetchUsageRecords(
  config: CloudflareBillingConfig,
  range?: { from: string; to: string },
): Promise<UsageRecord[]> {
  const query = range ? `?${new URLSearchParams(range)}` : "";
  const response = await fetch(
    `${API_BASE}/accounts/${config.accountId}/billable-usage${query}`,
    {
      headers: { Authorization: `Bearer ${config.token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(60_000),
    },
  );
  if (!response.ok) {
    const detail = (await response.text().catch(() => "")).slice(0, 300);
    throw new CloudflareBillingError(response.status, detail);
  }
  const body = (await response.json().catch(() => null)) as {
    success?: unknown;
    result?: unknown;
  } | null;
  if (body?.success !== true || !Array.isArray(body.result)) {
    throw new CloudflareBillingError(response.status, "unexpected_body");
  }
  return body.result as UsageRecord[];
}

function utcDay(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

function earliestDay(
  records: UsageRecord[],
  field: "BillingPeriodStart" | "ChargePeriodStart",
): string | null {
  let earliest: string | null = null;
  for (const record of records) {
    const day = utcDay(record?.[field]);
    if (day !== null && (earliest === null || day < earliest)) earliest = day;
  }
  return earliest;
}

/**
 * 日付指定なしで現在の請求期間を読み、行が無ければ fromDay 〜 toDay を指定して取り直す。
 * fromDay が請求期間の起点より前なら、起点の日までを追加で読み、起点より前の行だけを足す。
 * 日 × サービスで集計し、対象期間 (UTC) への絞り込みは呼ぶ側で行う。
 */
export async function fetchCloudflareCharges(
  config: CloudflareBillingConfig,
  fromDay: string,
  toDay: string,
): Promise<CloudflareCharges> {
  let records = await fetchUsageRecords(config);
  if (records.length === 0) {
    records = await fetchUsageRecords(config, { from: fromDay, to: toDay });
  } else {
    const periodStart =
      earliestDay(records, "BillingPeriodStart") ??
      earliestDay(records, "ChargePeriodStart");
    if (periodStart !== null && periodStart > fromDay) {
      const earlier = await fetchUsageRecords(config, {
        from: fromDay,
        to: periodStart,
      });
      const previousRecords = earlier.filter((record) => {
        const day = utcDay(record?.ChargePeriodStart);
        return day !== null && day < periodStart;
      });
      records = records.concat(previousRecords);
    }
  }

  const cells = new Map<string, CloudflareCostCell>();
  const currencies = new Set<string>();
  const categories = new Set<string>();
  const periodStartTimes = new Set<string>();
  const periodHours = new Set<number>();
  let invalid = 0;

  for (const item of records) {
    const start =
      typeof item?.ChargePeriodStart === "string"
        ? new Date(item.ChargePeriodStart)
        : null;
    const effective = amount(item?.EffectiveCost);
    const billed = amount(item?.BilledCost);
    if (
      !start ||
      Number.isNaN(start.getTime()) ||
      effective === null ||
      billed === null
    ) {
      invalid += 1;
      continue;
    }
    const iso = start.toISOString();
    periodStartTimes.add(iso.slice(11, 16));
    if (typeof item.ChargePeriodEnd === "string") {
      const end = new Date(item.ChargePeriodEnd);
      if (!Number.isNaN(end.getTime())) {
        periodHours.add(
          Math.round(((end.getTime() - start.getTime()) / 3_600_000) * 100) /
            100,
        );
      }
    }
    const currency = text(item.BillingCurrency);
    if (currency) currencies.add(currency);
    const category = text(item.ChargeCategory);
    if (category) categories.add(category);

    const day = iso.slice(0, 10);
    const project =
      text(item.ServiceFamilyName) ?? text(item.ServiceName) ?? "(other)";
    const key = `${day}\u0000${project}`;
    const cell = cells.get(key) ?? {
      day,
      project,
      effective: 0,
      billed: 0,
      charges: 0,
    };
    cell.effective += effective;
    cell.billed += billed;
    cell.charges += 1;
    cells.set(key, cell);
  }

  return {
    cells: [...cells.values()].sort(
      (a, b) =>
        a.day.localeCompare(b.day) || a.project.localeCompare(b.project),
    ),
    rows: records.length,
    invalid,
    shape: {
      currencies: [...currencies].sort(),
      categories: [...categories].sort(),
      periodStartTimes: [...periodStartTimes].sort(),
      periodHours: [...periodHours].sort((a, b) => a - b),
    },
  };
}
