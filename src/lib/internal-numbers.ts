// 社内向け数値画面 (/internal/numbers) の型と、表示用の計算。
//
// 数字そのものは DB 関数 internal_numbers_dashboard が数えて返す
// (supabase/migrations/20261122140000_internal_numbers_dashboard.sql)。
// ここは受け取った値の足し算と割り算だけを行う。サーバーとクライアントの両方から
// 読むので、サーバー専用・クライアント専用の API は置かない。

export interface NumbersHourEvents {
  started: number;
  completed: number;
  result_viewed: number;
  paywall_card: number;
  paywall_modal: number;
  cta: number;
  checkout: number;
  paid: number;
  paid_full: number;
  tako_viewed: number;
  invite_clicked: number;
  friend_landing: number;
  friend_completed: number;
  friend_to_self: number;
  tako_paywall: number;
  tako_cta: number;
  tako_checkout: number;
  tako_paid: number;
  share_clicked: number;
}

export interface NumbersHour {
  h: number;
  diagnoses: number;
  ad_diagnoses: number;
  gross: number;
  refunded: number;
  net: number;
  purchases: number;
  purchases_full: number;
  purchases_upgrade: number;
  events: NumbersHourEvents;
}

export interface NumbersSubtotal {
  diagnoses: number;
  ad_diagnoses: number;
  gross: number;
  refunded: number;
  net: number;
  purchases: number;
  purchases_full: number;
  purchases_upgrade: number;
}

export interface NumbersSource {
  source: string;
  is_ad: boolean;
  diagnoses: number;
  purchasers: number;
  net: number;
}

export interface NumbersDayBlock {
  day: string;
  /** この 1 日分を数えた時刻。終わった日は控えから出すので、今より前のことがある。 */
  computed_at?: string | null;
  hours: NumbersHour[];
  /** 今日なら現在時刻まで、比較日なら同じ経過時間までの小計。 */
  until_cut: NumbersSubtotal;
  cohort: { diagnosers: number; friend_owners: number; sharers: number };
  /** イベント名 → その日の重複を除いたセッション数。 */
  sessions: Record<string, number>;
  sources: NumbersSource[];
}

export interface NumbersPayload {
  meta: {
    generated_at: string;
    locale: string;
    day: string;
    compare_day: string;
    is_today: boolean;
    elapsed_seconds: number;
    events_through: string | null;
    compare_events_through: string | null;
    /**
     * ファネル (イベント) の集計が済んでいるか。古い日は 1 回の呼び出しで数え切れない
     * ことがあり、そのときは false。もう一度呼ぶと続きから数える。
     */
    events_complete?: boolean;
    compare_events_complete?: boolean;
    /** 比較日をまだ数えていない (古い日は 1 回の呼び出しで 2 日分を数え切れない)。 */
    compare_pending?: boolean;
    duration_ms: number;
  };
  day: NumbersDayBlock;
  compare: NumbersDayBlock;
  /** 表示日の前 7 日の、時間別の平均。控えのある日だけで平均する。 */
  baseline?: NumbersBaseline;
  /** 広告費 (表示日・比較日・直近 7 日)。広告費の SQL がまだ入っていない環境では無い。 */
  costs?: {
    day: NumbersCosts;
    compare: NumbersCosts;
    recent: Record<string, NumbersCosts>;
  };
  settings?: NumbersSettings;
}

export interface NumbersCostHour {
  h: number;
  /** その時間帯の広告費 (実績と推定の合計)。 */
  cost: number;
  /** うち、実績の分 (エクスポート、または日別の手入力)。 */
  actual: number;
  /** うち、配信計画からの推定の分 (実績が入っていない時間帯)。 */
  plan: number;
}

export interface NumbersCosts {
  hours: NumbersCostHour[];
  mediums: { medium: string; actual: number; plan: number }[];
  /** 実績が 1 つでも入っているか (0 円の実績と「未入力」を分ける)。 */
  has_actual: boolean;
  /** 時間別の実績が入っている最後の時間帯。無ければ null。 */
  actual_through_hour: number | null;
  /** この日に時間別の実績が入っているアカウントの数。 */
  accounts_with_actual: number;
  /** 直近 7 日に実績のあるアカウントの数 (この日の分がそろっているかの目安)。 */
  accounts_recent: number;
}

/** 利益の概算に使う単価 (利益ダッシュボードの「設定」と同じ)。 */
export interface NumbersSettings {
  fee_rate: number;
  server_cost_per_diagnosis: number;
  ai_cost_per_purchase: number;
  ai_cost_per_upgrade: number;
}

/** 平均の 1 時間分。件数も小数になる。 */
export type NumbersBaselineHour = Omit<NumbersHour, "events">;

export interface NumbersBaseline {
  /** 平均に入った日数 (0〜7)。 */
  days: number;
  from: string;
  to: string;
  hours: NumbersBaselineHour[];
}

const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
/** これより前の日は受け付けない (古い日を初めて開くと 1 日分を数え直すため)。 */
export const NUMBERS_EARLIEST_DAY = "2026-01-01";

/** ファネルの集計がまだ途中か (表示日・比較日のどちらか)。 */
export function isNumbersCatchingUp(payload: NumbersPayload): boolean {
  return (
    payload.meta.events_complete === false ||
    payload.meta.compare_events_complete === false ||
    payload.meta.compare_pending === true
  );
}

/** YYYY-MM-DD として実在する日付か。 */
export function isValidNumbersDay(
  value: string | null | undefined,
): value is string {
  if (!value) return false;
  const match = DAY_PATTERN.exec(value);
  if (!match) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value &&
    value >= NUMBERS_EARLIEST_DAY
  );
}

/** YYYY-MM-DD に日数を足す (暦の計算だけ。時刻・タイムゾーンは関係しない)。 */
export function shiftNumbersDay(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** 今の JST の日付 (YYYY-MM-DD)。 */
export function todayInJst(now: Date = new Date()): string {
  return new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

/** 分母が 0 のときは null (0% と「計算できない」を区別する)。 */
export function ratio(numerator: number, denominator: number): number | null {
  return denominator > 0 ? numerator / denominator : null;
}

export function sumHours(
  hours: NumbersHour[],
  pick: (hour: NumbersHour) => number,
): number {
  return hours.reduce((total, hour) => total + pick(hour), 0);
}

export function sumEvents(
  hours: NumbersHour[],
  key: keyof NumbersHourEvents,
): number {
  return hours.reduce((total, hour) => total + hour.events[key], 0);
}

/** 上部に並べる主要指標。 */
export type HeadlineKey =
  | "diagnoses"
  | "net"
  | "purchases_full"
  | "purchase_rate"
  | "net_per_diagnosis";

/** 指標の計算に使う数字。1 時間分 (NumbersHour) にも小計 (NumbersSubtotal) にもある。 */
export type HeadlineAmounts = Pick<
  NumbersSubtotal,
  "diagnoses" | "net" | "purchases_full"
>;
/** グラフに並べる 1 時間分。表示日・比較日・平均のどれでも同じ形で扱う。 */
export type HeadlineHour = HeadlineAmounts & { h: number };

export interface HeadlineDefinition {
  key: HeadlineKey;
  label: string;
  /** グラフの見出しに添える、数え方の一言。 */
  hint: string;
  kind: "count" | "yen" | "rate" | "yen_decimal";
  /** 分子。分母が無い指標は、これがそのまま値になる。 */
  numerator: (amounts: HeadlineAmounts) => number;
  /** 率や単価の分母。足し上げるときは分子と分母を別々に足してから割る。 */
  denominator?: (amounts: HeadlineAmounts) => number;
}

export const HEADLINES: HeadlineDefinition[] = [
  {
    key: "diagnoses",
    label: "診断数",
    hint: "診断を完了した人数",
    kind: "count",
    numerator: (x) => x.diagnoses,
  },
  {
    key: "net",
    label: "純売上",
    hint: "購入時刻で計上し、返金を引いた金額",
    kind: "yen",
    numerator: (x) => x.net,
  },
  {
    key: "purchases_full",
    label: "買い切り",
    hint: "完全版の購入件数",
    kind: "count",
    numerator: (x) => x.purchases_full,
  },
  {
    key: "purchase_rate",
    label: "課金率",
    hint: "買い切り ÷ 診断数",
    kind: "rate",
    numerator: (x) => x.purchases_full,
    denominator: (x) => x.diagnoses,
  },
  {
    key: "net_per_diagnosis",
    label: "診断あたり売上",
    hint: "純売上 ÷ 診断数",
    kind: "yen_decimal",
    numerator: (x) => x.net,
    denominator: (x) => x.diagnoses,
  },
];

export function headlineValue(
  definition: HeadlineDefinition,
  amounts: HeadlineAmounts,
): number | null {
  return definition.denominator
    ? ratio(definition.numerator(amounts), definition.denominator(amounts))
    : definition.numerator(amounts);
}

export type HeadlineSeriesMode = "hourly" | "cumulative";

/**
 * グラフ用の 24 個の値。lastHour より先 (まだ来ていない時間帯) は null。
 * 累計は、その時間帯の終わりまでを足したもの。率と単価は、分子と分母を別々に足してから割る。
 */
export function headlineSeries(
  definition: HeadlineDefinition,
  hours: HeadlineHour[],
  mode: HeadlineSeriesMode,
  lastHour: number,
): (number | null)[] {
  let numerator = 0;
  let denominator = 0;
  return hours.map((hour) => {
    if (hour.h > lastHour) return null;
    if (mode === "hourly") return headlineValue(definition, hour);
    numerator += definition.numerator(hour);
    if (!definition.denominator) return numerator;
    denominator += definition.denominator(hour);
    return ratio(numerator, denominator);
  });
}

/**
 * 何と比べるか。
 *   average   直近 7 日の平均
 *   previous  前日
 *   week      1 週間前 (同じ曜日)
 *   date:...  好きな日付
 */
export type ComparisonId = "average" | "previous" | "week" | `date:${string}`;

/** 同時に重ねられる比較相手の数。3 つ以上重ねると、線の色を見分けにくくなる。 */
export const MAX_COMPARISONS = 2;

export interface NumbersComparison {
  id: ComparisonId;
  /** "直近7日平均" や "11/21(土)"。 */
  label: string;
  /** 幅の狭い場所で使う短い名前。"7日平均" や "前日"。 */
  shortLabel: string;
  hours: HeadlineHour[];
  /** 表示日と同じ時刻までの小計 (今日でなければ 1 日分)。 */
  untilCut: HeadlineAmounts;
  fullDay: HeadlineAmounts;
  /** 相手が 1 日のとき、その 1 日分 (ファネルや口コミの比較に使う)。平均には無い。 */
  block?: NumbersDayBlock;
}

function sumAmounts(
  hours: HeadlineHour[],
  untilHours: number,
): HeadlineAmounts {
  const total = { diagnoses: 0, net: 0, purchases_full: 0 };
  for (const hour of hours) {
    // 途中の時間帯は、その時間帯の数字を経過した割合だけ足す。
    const share = Math.max(0, Math.min(1, untilHours - hour.h));
    total.diagnoses += hour.diagnoses * share;
    total.net += hour.net * share;
    total.purchases_full += hour.purchases_full * share;
  }
  return total;
}

/** 比較相手が指す日付。平均のように 1 日ではないものは null。 */
export function comparisonDay(
  payload: NumbersPayload,
  id: ComparisonId,
): string | null {
  if (id === "average") return null;
  if (id === "previous") return shiftNumbersDay(payload.meta.day, -1);
  if (id === "week") return shiftNumbersDay(payload.meta.day, -7);
  return id.slice("date:".length);
}

/**
 * 比較相手を 1 つの形にそろえる。まだ使えないとき (平均の元になる日が無い、その日の
 * 数字をまだ取っていない) は null。extraBlocks は、あとから取った日付ごとの 1 日分。
 */
export function buildComparison(
  payload: NumbersPayload,
  id: ComparisonId,
  extraBlocks: Record<string, NumbersDayBlock | undefined> = {},
): NumbersComparison | null {
  const { meta, compare, baseline } = payload;
  const untilHours = meta.is_today ? meta.elapsed_seconds / 3600 : 24;

  if (id === "average") {
    if (!baseline || baseline.days < 1 || baseline.hours.length !== 24)
      return null;
    return {
      id,
      label: `直近${baseline.days}日平均`,
      shortLabel: `${baseline.days}日平均`,
      hours: baseline.hours,
      untilCut: sumAmounts(baseline.hours, untilHours),
      fullDay: sumAmounts(baseline.hours, 24),
    };
  }

  const day = comparisonDay(payload, id);
  if (!day) return null;
  const dayLabel = formatNumbersDay(day);
  const names =
    id === "previous"
      ? { label: `前日 ${dayLabel}`, shortLabel: "前日" }
      : id === "week"
        ? { label: `1週間前 ${dayLabel}`, shortLabel: "1週間前" }
        : { label: dayLabel, shortLabel: dayLabel };

  // 最初の応答に入っている比較日は、同じ時刻までの小計が分単位で正確。
  if (day === meta.compare_day && !meta.compare_pending) {
    return {
      id,
      ...names,
      hours: compare.hours,
      untilCut: compare.until_cut,
      fullDay: sumAmounts(compare.hours, 24),
      block: compare,
    };
  }
  // あとから取った日は 1 日分で届く。同じ時刻までの小計は、時間別の数字から出す。
  const block = extraBlocks[day];
  if (!block) return null;
  return {
    id,
    ...names,
    hours: block.hours,
    untilCut: sumAmounts(block.hours, untilHours),
    fullDay: sumAmounts(block.hours, 24),
    block,
  };
}

/**
 * 何も選んでいないときの比べる相手。前日 (2026-11-22 本人の指定)。
 * 直近 7 日平均などは、画面の「比べる相手」から選ぶ。
 */
export const DEFAULT_COMPARISON_ID: ComparisonId = "previous";

/** 画面に並べる順。選んだ相手のうち、いちばん左のものを増減の基準にする。 */
export function sortComparisonIds(ids: ComparisonId[]): ComparisonId[] {
  const rank = (id: ComparisonId) =>
    id === "average" ? 0 : id === "previous" ? 1 : id === "week" ? 2 : 3;
  return [...new Set(ids)].sort(
    (x, y) => rank(x) - rank(y) || (x < y ? 1 : x > y ? -1 : 0),
  );
}

/**
 * 0 時から untilHours 時間たった時点までの広告費。
 * 実績は届いている分をそのまま足し、推定 (配信計画) は途中の時間帯を経過した割合だけ足す。
 */
export function costUntil(
  costs: NumbersCosts,
  untilHours: number,
): { cost: number; actual: number; plan: number } {
  let actual = 0;
  let plan = 0;
  for (const hour of costs.hours) {
    const share = Math.max(0, Math.min(1, untilHours - hour.h));
    if (share > 0) actual += hour.actual;
    plan += hour.plan * share;
  }
  return { cost: actual + plan, actual, plan };
}

export interface NumbersEconomics {
  cost: number;
  fee: number;
  server: number;
  ai: number;
  /** 純売上 − 決済手数料 − サーバー費 − AI費 (どちらも実額、無ければ概算) − 広告費。 */
  profit: number;
  /** 広告費 ÷ 広告流入の診断数。 */
  cpaAd: number | null;
  /** 広告費 ÷ 診断数 (全体)。 */
  cpaAll: number | null;
}

/** AI費の概算 (買い切り・アップグレード 1 件あたりの単価 × 件数)。 */
function aiCostEstimate(
  amounts: Pick<NumbersSubtotal, "purchases_full" | "purchases_upgrade">,
  settings: NumbersSettings,
): number {
  return (
    amounts.purchases_full * settings.ai_cost_per_purchase +
    amounts.purchases_upgrade * settings.ai_cost_per_upgrade
  );
}

/**
 * 利益ダッシュボードの「参考利益」と同じ計算。serverActual・aiActual (サーバー費・AI費の
 * 実額、円) を渡すと、概算の代わりにそれを引く。serverActual には、実額が無い日の
 * 月額の日割りの見積もり (serverCostFixedEstimate) を渡してもよい。
 */
export function economics(
  amounts: Pick<
    NumbersSubtotal,
    | "net"
    | "diagnoses"
    | "ad_diagnoses"
    | "purchases_full"
    | "purchases_upgrade"
  >,
  cost: number,
  settings: NumbersSettings,
  serverActual: number | null = null,
  aiActual: number | null = null,
): NumbersEconomics {
  const fee = amounts.net * settings.fee_rate;
  const server =
    serverActual ?? amounts.diagnoses * settings.server_cost_per_diagnosis;
  const ai = aiActual ?? aiCostEstimate(amounts, settings);
  return {
    cost,
    fee,
    server,
    ai,
    profit: amounts.net - fee - server - ai - cost,
    cpaAd: ratio(cost, amounts.ad_diagnoses),
    cpaAll: ratio(cost, amounts.diagnoses),
  };
}

const countFormat = new Intl.NumberFormat("ja-JP");

export function formatNumbersValue(
  value: number | null,
  kind: HeadlineDefinition["kind"],
): string {
  if (value === null || !Number.isFinite(value)) return "–";
  if (kind === "count") {
    // 平均は小数になる。10 未満だけ小数 1 桁を残し、それ以上は整数に丸める。
    const rounded =
      Number.isInteger(value) || Math.abs(value) >= 10
        ? Math.round(value)
        : Math.round(value * 10) / 10;
    return countFormat.format(rounded);
  }
  if (kind === "yen") return `¥${countFormat.format(Math.round(value))}`;
  if (kind === "yen_decimal") return `¥${value.toFixed(2)}`;
  return `${(value * 100).toFixed(2)}%`;
}

export interface NumbersDelta {
  /** 符号なしの大きさ。"5.9%" や "0.03pt"。 */
  text: string;
  direction: "up" | "down" | "flat";
}

/**
 * 比較日との差。数と金額は増減率 (%)、率はポイント差 (pt)。
 * 比べられないとき (どちらかが無い、比較日が 0) は null。
 */
export function numbersDelta(
  current: number | null,
  previous: number | null,
  kind: HeadlineDefinition["kind"],
): NumbersDelta | null {
  if (current === null || previous === null) return null;
  if (kind !== "rate" && previous === 0) return null;
  const change =
    kind === "rate"
      ? (current - previous) * 100
      : ((current - previous) / previous) * 100;
  const digits = kind === "rate" ? 2 : 1;
  const rounded = Number(Math.abs(change).toFixed(digits));
  return {
    text: `${rounded.toFixed(digits)}${kind === "rate" ? "pt" : "%"}`,
    direction: rounded === 0 ? "flat" : change > 0 ? "up" : "down",
  };
}

/** "2026-11-22" → "11/22(日)"。 */
export function formatNumbersDay(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  const weekday = "日月火水木金土"[date.getUTCDay()];
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()}(${weekday})`;
}

/** ISO 時刻 → JST の "13:21"。 */
export function formatNumbersClock(iso: string): string {
  const date = new Date(new Date(iso).getTime() + 9 * 3600 * 1000);
  return `${date.getUTCHours()}:${String(date.getUTCMinutes()).padStart(2, "0")}`;
}

/* ------------------------------------------------------------ 日次の推移 */

/** 日次の推移で使う、1 日分の合計。 */
export type NumbersDailyAmounts = Pick<
  NumbersSubtotal,
  "diagnoses" | "ad_diagnoses" | "net" | "purchases_full" | "purchases_upgrade"
>;

/** その日の広告費。actual が実績、plan が配信計画からの推定。 */
export interface NumbersDailyCost {
  actual: number;
  plan: number;
  has_actual: boolean;
}

/** /api/internal/numbers/daily が返す 1 日分。控えが無い日は totals・cohort が null。 */
export interface NumbersDailyDay {
  day: string;
  counted: boolean;
  computed_at: string | null;
  totals: NumbersSubtotal | null;
  cohort: NumbersDayBlock["cohort"] | null;
  cost: NumbersDailyCost & {
    accounts_with_actual: number;
    accounts_recent: number;
  };
}

/**
 * X の広告費の実績を、アカウント × 日で足したもの (月の推移の「アカウント別」の表)。
 * 配信計画からの推定は入らない。
 */
export interface NumbersAdAccountsDaily {
  /** その月に実績があるアカウント。月の合計が大きい順。 */
  accounts: { code: string; name: string; total: number }[];
  /** 実績がある日だけ。spend は「アカウント記号 → その日の金額」(実績が無いアカウントは入らない)。 */
  days: { day: string; total: number; spend: Record<string, number> }[];
}

/**
 * サーバー費の実額 (Vercel の請求額、米ドル) を円に直すときの為替 (1 ドルあたりの円)。
 * 2026 年 11 月の相場 (158〜160 円) から決めた固定の値。相場が大きく動いたら直す。
 */
export const SERVER_COST_USD_JPY = 160;

/**
 * サーバー費を取り込んでいる提供元。取り込み (src/lib/internal-numbers-server-costs.ts) と、
 * 実額がまだ無い日の見積もり (serverCostFixedEstimate) の両方で使う。
 *
 * * startHourJst: 1 日 (課金期間) が始まる日本時間の時刻。日本時間の 1 日は、前の日に始まった
 *   課金期間の後ろ startHourJst 時間と、その日に始まる課金期間の前 (24 − startHourJst) 時間で
 *   できているので、時間の比で分け直す。Vercel は 17 時 (夏時間の間は 16 時だが分け方は変えない)、
 *   Cloudflare は UTC の 0 時 = 9 時。
 * * from / to: 料金がある日本時間の日の範囲 (両端を含む、null は限りなし)。この範囲の日は、
 *   前後 2 つの課金期間がそろうまで、その日を実額にしない (少ない金額で利益を出さないため)。
 *   使うのをやめたら、最後の日を to に入れる。
 * * prefix: 画面のプロジェクト名の前に付ける名前 (同じ名前のプロジェクトと混ざらないように)。
 * * monthlyBaseUsd: 取り込む料金に入らない月額。その月の日数で割って毎日足す。
 * * estimate: 実額がまだ無い日の見積もり方。"per_diagnosis" は診断 1 件あたりの単価 (設定の
 *   server_cost_per_diagnosis) × 診断数、"fixed" は月額の日割り (従量は込みの枠に収まる前提)。
 */
export const SERVER_COST_PROVIDERS: readonly {
  provider: string;
  startHourJst: number;
  from: string | null;
  to: string | null;
  prefix: string;
  monthlyBaseUsd: number;
  estimate: "per_diagnosis" | "fixed";
}[] = [
  {
    // 2026-11-30 に本番を Cloudflare へ移し、12-02 に Vercel への自動反映を止めた。
    // Vercel のチームは会社のサイトなどで使い続けるので、12-02 からの請求はワタシのトリセツに入れない。
    provider: "vercel",
    startHourJst: 17,
    from: null,
    to: "2026-12-01",
    prefix: "",
    monthlyBaseUsd: 0,
    estimate: "per_diagnosis",
  },
  {
    // 2026-11-28 に Workers Paid を始めた。利用料の入口は従量の分だけを返し、月額 5 ドルは入らない。
    // 11/28 (UTC) の課金期間からなので、前後がそろう 11/29 (日本時間) から。
    // 従量はほぼ込みの枠に収まる (2026-12-02 時点) ので、実額が届くまでは月額の日割りで見積もる。
    provider: "cloudflare",
    startHourJst: 9,
    from: "2026-11-29",
    to: null,
    prefix: "Cloudflare: ",
    monthlyBaseUsd: 5,
    estimate: "fixed",
  },
];

/** その日が入っている月の日数。 */
export function serverCostDaysInMonth(day: string): number {
  const date = new Date(`${day.slice(0, 7)}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + 1, 0);
  return date.getUTCDate();
}

/**
 * 実額がまだ無い日のサーバー費を、月額の日割りで見積もった円。fractionOfDay は、その日のうち
 * 数え終わった割合 (今日なら今の時刻まで)。診断数で見積もる提供元 (Vercel) が動いていた日は null
 * (呼び出し側は、これまでどおり診断 1 件あたりの単価で見積もる)。
 *
 * Cloudflare の利用料は約 2 日遅れで届くので、本番を移した 2026-12-02 からは、届くまでの
 * 日をこれで見積もる。単価 (Vercel の頃の値) で見積もると、何十倍にも多く出る。
 */
export function serverCostFixedEstimate(
  day: string,
  fractionOfDay = 1,
): number | null {
  let total = 0;
  for (const entry of SERVER_COST_PROVIDERS) {
    if (entry.from !== null && day < entry.from) continue;
    if (entry.to !== null && day > entry.to) continue;
    if (entry.estimate === "per_diagnosis") return null;
    total +=
      (entry.monthlyBaseUsd * SERVER_COST_USD_JPY) / serverCostDaysInMonth(day);
  }
  return total * Math.min(Math.max(fractionOfDay, 0), 1);
}

/**
 * サーバー費の実額 (Vercel の請求額) を、日 × プロジェクトで並べたもの (月の推移)。
 * 金額は円 (固定の為替で換算)。day は日本時間の日で、17 時区切りの課金期間を時間の比で分け直してある。
 */
export interface NumbersServerCostsDaily {
  currency: "JPY";
  /** 換算に使った為替 (1 ドルあたりの円)。 */
  usd_jpy: number;
  /** その月に料金があるプロジェクト。月の合計が大きい順 (小さいものは「そのほか」にまとめる)。 */
  projects: { key: string; name: string; total: number }[];
  /** 実額がそろった日だけ。cost は「プロジェクトの key → その日の金額」。 */
  days: { day: string; total: number; cost: Record<string, number> }[];
}

/**
 * AI費を、日本時間の日 × 機能で並べたもの (月の推移)。利用の記録 (トークン数) に Anthropic の
 * 単価を掛けた金額を、サーバー費と同じ固定の為替で円に直してある。終わった日だけ。
 */
export interface NumbersAiCostsDaily {
  currency: "JPY";
  usd_jpy: number;
  /** その月に利用がある機能。月の合計が大きい順。 */
  features: { key: string; name: string; total: number }[];
  days: { day: string; total: number; cost: Record<string, number> }[];
  /**
   * Claude Console の費用 (実額、円)。取り込みが済んだ日だけ。鍵を入れていない間は空。
   * ある日は、利用の記録から出した金額よりこちらを使う。
   */
  console_days: { day: string; total: number }[];
}

export interface NumbersDailyPayload {
  days: NumbersDailyDay[];
  settings: NumbersSettings | null;
  /** サーバーが見た今日 (JST)。 */
  today: string;
  /** アカウント別の X の広告費。null・無しなら、読めなかった。 */
  ad_accounts?: NumbersAdAccountsDaily | null;
  /** サーバー費の実額 (日 × プロジェクト)。null・無しなら、読めなかった。 */
  server_costs?: NumbersServerCostsDaily | null;
  /** AI費 (日 × 機能)。null・無しなら、読めなかった。 */
  ai_costs?: NumbersAiCostsDaily | null;
  /**
   * その月に使ったクーポンの額 (手入力)。amount が null なら未入力。
   * coupon 自体が null・無しなら、保存先がまだ無い (入力欄を出さない)。
   */
  coupon?: { amount: number | null } | null;
}

/** 表の 1 行。数字がまだ無い項目は null。 */
export interface NumbersDailyRow {
  day: string;
  amounts: NumbersDailyAmounts | null;
  /** 買い切り ÷ 診断数。 */
  rate: number | null;
  /** 純売上 ÷ 診断数。 */
  perDiagnosis: number | null;
  /** 広告以外から来た人 ÷ 診断数。 */
  nonAdShare: number | null;
  friendRate: number | null;
  shareRate: number | null;
  /** 広告費 (実績 + 推定)。実績も配信計画も無い日は null。 */
  cost: number | null;
  /** 広告費のうち、配信計画からの推定の分。 */
  costPlan: number;
  /** サーバー費 (円)。実額があれば実額、無ければ診断 1 件あたりの概算。単価も無ければ null。 */
  server: number | null;
  /** サーバー費が概算か (実額がまだ取り込まれていない日)。 */
  serverEstimated: boolean;
  /** AI費 (円)。実額があれば実額、無ければ買い切り・アップグレード 1 件あたりの概算。 */
  ai: number | null;
  /** AI費が概算か (実額がまだ保存されていない日)。 */
  aiEstimated: boolean;
  /** AI費が、利用の記録に単価を掛けた金額か (Claude Console の実額がまだ無い日)。 */
  aiFromUsage: boolean;
  economics: NumbersEconomics | null;
}

/** 時間別の数字を、日次の推移で使う 1 日分の合計にする。 */
export function dailyAmounts(hours: NumbersHour[]): NumbersDailyAmounts {
  const total: NumbersDailyAmounts = {
    diagnoses: 0,
    ad_diagnoses: 0,
    net: 0,
    purchases_full: 0,
    purchases_upgrade: 0,
  };
  for (const hour of hours) {
    total.diagnoses += hour.diagnoses;
    total.ad_diagnoses += hour.ad_diagnoses;
    total.net += hour.net;
    total.purchases_full += hour.purchases_full;
    total.purchases_upgrade += hour.purchases_upgrade;
  }
  return total;
}

/** 1 日分の合計と広告費から、表の 1 行を作る。 */
export function buildDailyRow(
  day: string,
  amounts: NumbersDailyAmounts | null,
  cohort: NumbersDayBlock["cohort"] | null,
  cost: NumbersDailyCost | null,
  settings: NumbersSettings | null,
  /** サーバー費の実額 (円)。まだ無い日は null。 */
  serverActual: number | null = null,
  /** AI費の実額 (円)。まだ無い日は null。 */
  aiActual: number | null = null,
  /** aiActual が、利用の記録に単価を掛けた金額か (Claude Console の実額ではない)。 */
  aiFromUsage = false,
): NumbersDailyRow {
  // jsonb の numeric は文字列で届くことがあるので、数に直してから使う。
  const actual = cost ? Number(cost.actual) : 0;
  const plan = cost ? Number(cost.plan) : 0;
  const total = cost && (cost.has_actual || plan > 0) ? actual + plan : null;
  // 実額がまだ無い日は、月額の日割りで見積もれる日 (Cloudflare だけの日) ならそれを使い、
  // 見積もれない日 (Vercel が動いていた日) は診断 1 件あたりの単価で見積もる。
  const serverValue =
    serverActual ?? (amounts ? serverCostFixedEstimate(day) : null);
  return {
    day,
    amounts,
    rate: amounts ? ratio(amounts.purchases_full, amounts.diagnoses) : null,
    perDiagnosis: amounts ? ratio(amounts.net, amounts.diagnoses) : null,
    nonAdShare: amounts
      ? ratio(amounts.diagnoses - amounts.ad_diagnoses, amounts.diagnoses)
      : null,
    friendRate: cohort ? ratio(cohort.friend_owners, cohort.diagnosers) : null,
    shareRate: cohort ? ratio(cohort.sharers, cohort.diagnosers) : null,
    cost: total,
    costPlan: plan,
    server:
      serverValue ??
      (amounts && settings
        ? amounts.diagnoses * settings.server_cost_per_diagnosis
        : null),
    serverEstimated: serverActual === null,
    ai:
      aiActual ??
      (amounts && settings ? aiCostEstimate(amounts, settings) : null),
    aiEstimated: aiActual === null,
    aiFromUsage: aiActual !== null && aiFromUsage,
    economics:
      amounts && total !== null && settings
        ? economics(amounts, total, settings, serverValue, aiActual)
        : null,
  };
}

/** 月の合計。数字がある日だけを足す。利益と CPA は、広告費も分かる日だけで出す。 */
export function sumDailyRows(rows: NumbersDailyRow[]): {
  days: number;
  amounts: NumbersDailyAmounts;
  rate: number | null;
  costDays: number;
  cost: number;
  costPlan: number;
  profit: number;
  cpaAd: number | null;
} {
  const amounts: NumbersDailyAmounts = {
    diagnoses: 0,
    ad_diagnoses: 0,
    net: 0,
    purchases_full: 0,
    purchases_upgrade: 0,
  };
  let days = 0;
  let costDays = 0;
  let cost = 0;
  let costPlan = 0;
  let profit = 0;
  let adDiagnoses = 0;
  for (const row of rows) {
    if (!row.amounts) continue;
    days += 1;
    amounts.diagnoses += row.amounts.diagnoses;
    amounts.ad_diagnoses += row.amounts.ad_diagnoses;
    amounts.net += row.amounts.net;
    amounts.purchases_full += row.amounts.purchases_full;
    amounts.purchases_upgrade += row.amounts.purchases_upgrade;
    if (row.cost === null || !row.economics) continue;
    costDays += 1;
    cost += row.cost;
    costPlan += row.costPlan;
    profit += row.economics.profit;
    adDiagnoses += row.amounts.ad_diagnoses;
  }
  return {
    days,
    amounts,
    rate: ratio(amounts.purchases_full, amounts.diagnoses),
    costDays,
    cost,
    costPlan,
    profit,
    cpaAd: adDiagnoses > 0 ? cost / adDiagnoses : null,
  };
}

/** "2026-11" を n か月ずらす。 */
export function shiftNumbersMonth(month: string, delta: number): string {
  const [year, index] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, index - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}
