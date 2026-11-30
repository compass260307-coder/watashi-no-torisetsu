"use client";

// 広告。X 広告の数字 (広告費・表示・クリック) と、サイトで数えた診断・購入を、アカウントごと・
// 日ごとに並べる。CPA は「サイトで数えた診断 1 件あたりの広告費」(数値画面の CPA と同じ考え方)。
//   * X で数えた診断完了は、投稿を見ただけの人も含み、アカウントをまたいで重複するので参考に出す。
//   * 購入・売上は「その日に診断した人が、いままでに」の数。新しい日ほど、あとから増える。
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  formatNumbersDay,
  isValidNumbersDay,
  shiftNumbersDay,
  todayInJst,
} from "@/lib/internal-numbers";
import {
  ADS_EARLIEST_DAY,
  ADS_MAX_DAYS,
  adsRates,
  sumAdsRows,
  targetingLabel,
  type AdsDayRow,
  type AdsPayload,
  type AdsTotals,
} from "@/lib/internal-numbers-ads";

import {
  DateButton,
  MiniBar,
  NUMBERS_GUTTER,
  NUMBERS_MAIN,
  NUMBERS_THEMES,
  NumbersHeader,
  OUTLINE_BUTTON,
  Section,
  Segmented,
  ThemeToggle,
  numberFormat,
  percent,
  yen,
} from "./numbers-ui";
import { useNumbersTheme } from "./use-numbers-theme";

type Status = "loading" | "ready" | "error" | "not_installed";
type Preset = "yesterday" | "three" | "week";

interface Range {
  from: string;
  to: string;
}

export const unitYen = (value: number | null) =>
  value === null ? "–" : `¥${value.toFixed(2)}`;
export const signedYen = (value: number | null) =>
  value === null ? "–" : `${value >= 0 ? "+" : "−"}¥${Math.abs(value).toFixed(2)}`;

/* ------------------------------------------------------------------ 取得 */

async function fetchAds(range: Range): Promise<AdsPayload | "not_installed"> {
  const response = await fetch(
    `/api/internal/numbers/ads?from=${range.from}&to=${range.to}`,
    { cache: "no-store", credentials: "same-origin" },
  );
  if (response.status === 503) {
    const body = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    if (body?.error === "ads_not_installed") return "not_installed";
  }
  if (!response.ok) throw new Error(`ads ${response.status}`);
  return (await response.json()) as AdsPayload;
}

function clampRange(range: Range, today: string): Range {
  const to = range.to > today ? today : range.to;
  let from = range.from < ADS_EARLIEST_DAY ? ADS_EARLIEST_DAY : range.from;
  if (from > to) from = to;
  const earliest = shiftNumbersDay(to, -(ADS_MAX_DAYS - 1));
  return { from: from < earliest ? earliest : from, to };
}

function presetRange(preset: Preset, today: string): Range {
  const yesterday = shiftNumbersDay(today, -1);
  if (preset === "yesterday") {
    return clampRange({ from: yesterday, to: yesterday }, today);
  }
  const span = preset === "three" ? 2 : 6;
  return clampRange({ from: shiftNumbersDay(today, -span), to: today }, today);
}

/* ------------------------------------------------------------------ 本体 */

export function NumbersAds() {
  const { theme, toggleTheme } = useNumbersTheme();
  const [range, setRange] = useState<Range | null>(null);
  const [data, setData] = useState<AdsPayload | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [preset, setPreset] = useState<Preset | null>(null);
  const latest = useRef(0);

  const load = useCallback(async (target: Range) => {
    const request = ++latest.current;
    try {
      const payload = await fetchAds(target);
      if (request !== latest.current) return;
      if (payload === "not_installed") {
        setStatus("not_installed");
        return;
      }
      setData(payload);
      setStatus("ready");
    } catch {
      if (request === latest.current) setStatus("error");
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await Promise.resolve();
      if (cancelled) return;
      const today = todayInJst();
      const params = new URLSearchParams(window.location.search);
      const from = params.get("from");
      const to = params.get("to");
      const asked =
        isValidNumbersDay(from) && isValidNumbersDay(to) && from <= to;
      const target = asked
        ? clampRange({ from, to }, today)
        : presetRange("three", today);
      setRange(target);
      if (!asked) setPreset("three");
      await load(target);
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

  const today = todayInJst();
  const shown = range ?? presetRange("three", today);

  const show = (target: Range, pressed: Preset | null = preset) => {
    const next = clampRange(target, today);
    setRange(next);
    setPreset(pressed);
    setData(null);
    setStatus("loading");
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}?from=${next.from}&to=${next.to}`,
    );
    void load(next);
  };

  const loading = status === "loading";
  const dateClass =
    "h-9 rounded-lg px-1.5 text-[15px] font-semibold tabular-nums transition-colors hover:bg-[var(--nb-surface-2)] sm:px-2.5";

  return (
    <main
      className={NUMBERS_MAIN}
      style={NUMBERS_THEMES[theme]}
      data-theme={theme}
    >
      <NumbersHeader
        current="ads"
        theme={theme}
        onToggleTheme={toggleTheme}
        onRefresh={() => show(shown)}
        busy={loading}
      >
        <div className="flex items-center">
          <DateButton
            label={formatNumbersDay(shown.from)}
            ariaLabel="期間の最初の日"
            value={shown.from}
            min={ADS_EARLIEST_DAY}
            max={today}
            onPick={(value) =>
              show({ from: value, to: value > shown.to ? value : shown.to }, null)
            }
            className={dateClass}
          />
          <span aria-hidden className="text-[var(--nb-text-3)]">
            〜
          </span>
          <DateButton
            label={formatNumbersDay(shown.to)}
            ariaLabel="期間の最後の日"
            value={shown.to}
            min={ADS_EARLIEST_DAY}
            max={today}
            onPick={(value) =>
              show({ from: value < shown.from ? value : shown.from, to: value }, null)
            }
            className={dateClass}
          />
        </div>
      </NumbersHeader>

      <div className={`grid gap-12 pt-6 sm:pt-7 xl:gap-14 ${NUMBERS_GUTTER}`}>
        <Segmented
          label="期間"
          value={preset ?? ("custom" as Preset)}
          onChange={(value) => show(presetRange(value, today), value)}
          options={[
            { value: "yesterday", label: "昨日" },
            { value: "three", label: "直近3日" },
            { value: "week", label: "直近7日" },
          ]}
        />

        {status === "not_installed" && (
          <p
            role="alert"
            className="rounded-xl bg-[var(--nb-surface-2)] px-5 py-5 text-base leading-relaxed"
          >
            広告の数字を出すための準備（データベースへのSQLの追加）が、まだ済んでいません。
          </p>
        )}
        {status === "error" && (
          <p
            role="alert"
            className="flex flex-wrap items-center gap-3 rounded-xl bg-[color-mix(in_srgb,var(--nb-down)_9%,transparent)] px-5 py-4 text-base leading-relaxed"
          >
            <span className="mr-auto">数字を取得できませんでした。</span>
            <button
              type="button"
              onClick={() => show(shown)}
              className={OUTLINE_BUTTON}
            >
              もう一度試す
            </button>
          </p>
        )}
        {loading && !data && <AdsSkeleton />}

        {data && status === "ready" && <AdsBody data={data} />}
      </div>
      <ThemeToggle theme={theme} onToggle={toggleTheme} variant="wide" />
    </main>
  );
}

function AdsSkeleton() {
  const block = "rounded-xl bg-[var(--nb-surface-2)]";
  return (
    <div aria-hidden className="grid animate-pulse gap-10">
      <div className="grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className={`${block} h-20`} />
        ))}
      </div>
      <div className={`${block} h-72`} />
      <div className={`${block} h-96`} />
    </div>
  );
}

/* ------------------------------------------------------------------ 中身 */

interface AccountGroup {
  accountId: string;
  label: string;
  targeting: string;
  rows: AdsDayRow[];
  totals: AdsTotals;
}

/** アカウント名の「|」より前だけ (「うみちゃん | 性格診断大好き」→「うみちゃん」)。 */
export function accountLabel(row: AdsDayRow): string {
  const name = row.accountName.split("|")[0].trim();
  return name || row.code || row.accountId || "不明なアカウント";
}

function groupByAccount(rows: AdsDayRow[]): AccountGroup[] {
  const map = new Map<string, AdsDayRow[]>();
  for (const row of rows) {
    const list = map.get(row.accountId) ?? [];
    list.push(row);
    map.set(row.accountId, list);
  }
  return [...map.entries()]
    .map(([accountId, list]) => {
      // 新しい日の行を先頭に (名前・絞り込みは新しい日のものを出す)。
      const sorted = [...list].sort((a, b) => b.day.localeCompare(a.day));
      return {
        accountId,
        label: accountLabel(sorted[0]),
        targeting: targetingLabel(sorted[0].targeting),
        rows: sorted,
        totals: sumAdsRows(sorted),
      };
    })
    .sort((a, b) => b.totals.spend - a.totals.spend);
}

export const COHORT_HINT =
  "購入・売上は、その日に診断した人が、いままでに買った分です。新しい日ほど、あとから増えます。";
export const CPA_HINT =
  "CPAは、サイトで数えた診断（リンクの utm_campaign が同じ人）1件あたりの広告費です。Xで数えた診断完了は、投稿を見ただけの人も含み、アカウントをまたいで重複して数えられるので、参考として右端に出しています。";

function AdsBody({ data }: { data: AdsPayload }) {
  const total = useMemo(() => sumAdsRows(data.rows), [data.rows]);
  const accounts = useMemo(() => groupByAccount(data.rows), [data.rows]);
  const rates = adsRates(total);

  if (data.rows.length === 0) {
    return (
      <p className="py-12 text-center text-base text-[var(--nb-text-2)]">
        この期間のX広告の数字は、まだ保存されていません
      </p>
    );
  }

  const includesToday = data.to >= data.today;
  const tiles = [
    {
      label: "広告費",
      value: yen(Math.round(total.spend)),
      note: includesToday ? "今日の途中までを含む" : "",
    },
    {
      label: "CPA",
      value: unitYen(rates.cpa),
      note: `診断 ${numberFormat.format(total.diagnosers)}`,
    },
    {
      label: "1人あたり売上",
      value: unitYen(rates.perPerson),
      note: `課金率 ${percent(rates.purchaseRate, 2)}`,
    },
    {
      label: "差し引き",
      value: signedYen(rates.margin),
      note: "1人あたり売上 − CPA",
      tone: rates.margin === null ? "" : rates.margin >= 0 ? "up" : "down",
    },
  ];

  return (
    <>
      <Section title="期間の合計" hint={`${CPA_HINT}${COHORT_HINT}`}>
        <dl className="grid grid-cols-2 gap-x-8 gap-y-8 pt-6 md:grid-cols-4">
          {tiles.map((tile) => (
            <div key={tile.label} className="min-w-0">
              <dt className="text-sm text-[var(--nb-text-2)]">{tile.label}</dt>
              <dd className="mt-1">
                <span
                  className={`block whitespace-nowrap text-[1.625rem] font-semibold leading-[1.2] tracking-[-0.025em] tabular-nums lg:text-[1.875rem] xl:text-[2.125rem] ${
                    tile.tone === "up"
                      ? "text-[var(--nb-up)]"
                      : tile.tone === "down"
                        ? "text-[var(--nb-down)]"
                        : ""
                  }`}
                >
                  {tile.value}
                </span>
                <div className="mt-1 min-h-5 text-sm leading-snug tabular-nums text-[var(--nb-text-3)]">
                  {tile.note}
                </div>
              </dd>
            </div>
          ))}
        </dl>
        {total.spendWithoutSite > 0 && (
          <p className="mt-5 text-sm leading-relaxed text-[var(--nb-text-3)]">
            投稿のリンクがまだ読めていない広告費 {yen(Math.round(total.spendWithoutSite))}{" "}
            は、CPAの計算から外しています。
          </p>
        )}
      </Section>

      <AccountTable accounts={accounts} total={total} />
      <DayTable accounts={accounts} />
      {data.unmatched.length > 0 && <UnmatchedTable data={data} />}
    </>
  );
}

/* ------------------------------------------------------------------ 表 */

export const quiet = (value: number | null | undefined) =>
  value === 0 ? "text-[var(--nb-faint)]" : "";
export const tone = (value: number | null) =>
  value === null ? "" : value >= 0 ? "text-[var(--nb-up)]" : "text-[var(--nb-down)]";

export const TABLE_CELL =
  "whitespace-nowrap border-b border-[var(--nb-border)] px-3 py-[11px] text-right tabular-nums last:pr-0";
export const TABLE_FIRST =
  "sticky left-0 whitespace-nowrap border-b border-[var(--nb-border)] bg-[var(--nb-bg)] py-[11px] pl-0 pr-3 text-left font-medium group-hover:bg-[var(--nb-surface-2)]";
// 文字の列 (アカウント・投稿・絞り込み)。数字の列と違って左にそろえる。
export const TEXT_CELL =
  "whitespace-nowrap border-b border-[var(--nb-border)] px-3 py-[11px] text-left";
export const TABLE_HEAD =
  "whitespace-nowrap border-b border-[var(--nb-border)] bg-[var(--nb-bg)] px-3 py-2.5 text-[13px] font-medium text-[var(--nb-text-3)] last:pr-0";

/** 見出し。最初の列は固定、続く textColumns 列 (文字の列) は左、残り (数字) は右にそろえる。 */
export function TableHead({
  labels,
  textColumns = 0,
}: {
  labels: string[];
  textColumns?: number;
}) {
  return (
    <thead>
      <tr>
        {labels.map((label, index) => (
          <th
            key={label}
            scope="col"
            className={`${TABLE_HEAD} ${
              index === 0
                ? "sticky left-0 z-[1] pl-0 text-left"
                : index <= textColumns
                  ? "text-left"
                  : "text-right"
            }`}
          >
            {label}
          </th>
        ))}
      </tr>
    </thead>
  );
}

/** 1 行分の数字のセル (アカウント別・日別で共通)。 */
export function MetricCells({
  totals,
  strong,
  peakSpend,
}: {
  totals: AdsTotals;
  strong: boolean;
  peakSpend: number | null;
}) {
  const r = adsRates(totals);
  const weight = strong ? "font-semibold" : "";
  return (
    <>
      <td className={`${TABLE_CELL} font-semibold`}>
        {peakSpend ? (
          <MiniBar share={totals.spend / peakSpend}>
            {yen(Math.round(totals.spend))}
          </MiniBar>
        ) : (
          yen(Math.round(totals.spend))
        )}
      </td>
      <td className={`${TABLE_CELL} font-semibold`}>{unitYen(r.cpa)}</td>
      <td className={`${TABLE_CELL} ${weight} ${quiet(totals.diagnosers)}`}>
        {numberFormat.format(totals.diagnosers)}
      </td>
      <td className={`${TABLE_CELL} ${weight}`}>{percent(r.purchaseRate, 2)}</td>
      <td className={`${TABLE_CELL} ${weight}`}>{unitYen(r.perPerson)}</td>
      <td className={`${TABLE_CELL} font-semibold ${tone(r.margin)}`}>
        {signedYen(r.margin)}
      </td>
      <td className={`${TABLE_CELL} ${weight}`}>{percent(r.twentiesShare)}</td>
      <td className={`${TABLE_CELL} ${weight}`}>{percent(r.ctr, 2)}</td>
      <td className={`${TABLE_CELL} ${weight}`}>{unitYen(r.cpc)}</td>
      <td className={`${TABLE_CELL} ${weight}`}>
        {r.cpm === null ? "–" : `¥${r.cpm.toFixed(1)}`}
      </td>
      <td className={`${TABLE_CELL} ${weight}`}>{percent(r.clickToDiagnosis)}</td>
      <td className={`${TABLE_CELL} text-[var(--nb-text-2)]`}>
        {unitYen(r.xCpa)}
      </td>
    </>
  );
}

export const METRIC_HEAD = [
  "広告費",
  "CPA",
  "診断",
  "課金率",
  "1人あたり売上",
  "差し引き",
  "20代",
  "CTR",
  "CPC",
  "CPM",
  "クリック→診断",
  "X計測CPA",
];

export const METRIC_HINT =
  "CTRは表示に対するリンクのクリック、CPCはリンクのクリック1回あたり、CPMは1,000回表示あたりの広告費です。「クリック→診断」は、リンクのクリックに対するサイトで数えた診断です。20代は、年代を答えた人の中での割合です。";

function AccountTable({
  accounts,
  total,
}: {
  accounts: AccountGroup[];
  total: AdsTotals;
}) {
  const peak = Math.max(1, ...accounts.map((group) => group.totals.spend));
  return (
    <Section
      title="アカウント別"
      plain
      hint={`期間の合計です。絞り込みは、期間の最後の日のものです。${METRIC_HINT}${CPA_HINT}${COHORT_HINT}`}
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-max border-separate border-spacing-0 text-base">
          <TableHead labels={["アカウント", "絞り込み", ...METRIC_HEAD]} textColumns={1} />
          <tbody>
            <tr>
              <th scope="row" className={`${TABLE_FIRST} font-semibold`}>
                合計
              </th>
              <td className={TABLE_CELL} />
              <MetricCells totals={total} strong peakSpend={null} />
            </tr>
            {accounts.map((group) => (
              <tr key={group.accountId} className="group hover:bg-[var(--nb-surface-2)]">
                <th scope="row" className={TABLE_FIRST}>
                  <AccountLink accountId={group.accountId} label={group.label} />
                </th>
                <td className={`${TEXT_CELL} text-[var(--nb-text-2)]`}>
                  {group.targeting}
                </td>
                <MetricCells totals={group.totals} strong={false} peakSpend={peak} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

/** アカウント名。押すとアカウント詳細を、いまの期間のまま開く。 */
function AccountLink({ accountId, label }: { accountId: string; label: string }) {
  const search = typeof window === "undefined" ? "" : window.location.search;
  return (
    <Link
      href={`/internal/numbers/ads/${accountId}${search}`}
      className="underline-offset-2 hover:underline"
    >
      {label}
    </Link>
  );
}

/**
 * 投稿。同じ文面で画像だけ違う投稿があるので、文面の頭と投稿 ID の末尾 4 桁を並べる。
 * 押すと X で投稿を開く。全文は、指を置くと出る。
 */
export function PostCell({ row }: { row: AdsDayRow }) {
  const text = row.tweetText?.replace(/\s+/g, " ").trim() ?? "";
  const short = text.length > 12 ? `${text.slice(0, 12)}...` : text;
  const id = row.tweetIds[0];
  if (!id) return <span className="text-[var(--nb-faint)]">–</span>;
  return (
    <a
      href={`https://x.com/i/status/${id}`}
      target="_blank"
      rel="noreferrer"
      title={text}
      className="text-[var(--nb-accent)] underline-offset-2 hover:underline"
    >
      {short || "投稿"}
      <span className="ml-1.5 tabular-nums text-[var(--nb-text-3)]">
        {id.slice(-4)}
      </span>
      {row.tweetIds.length > 1 && ` ほか${row.tweetIds.length - 1}本`}
    </a>
  );
}

function DayTable({ accounts }: { accounts: AccountGroup[] }) {
  const rows = accounts
    .flatMap((group) => group.rows.map((row) => ({ row, group })))
    .sort(
      (a, b) =>
        b.row.day.localeCompare(a.row.day) || b.row.spend - a.row.spend,
    );
  const peak = Math.max(1, ...rows.map(({ row }) => row.spend));
  return (
    <Section
      title="日別"
      plain
      hint={`アカウント × 日の行です。1つのアカウントは1日に1本の投稿を、1つの絞り込みで出しています（キャンペーンA/B/Cは予算を分けているだけ）。${METRIC_HINT}${COHORT_HINT}`}
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-max border-separate border-spacing-0 text-base">
          <TableHead
            labels={["日付", "アカウント", "投稿", "絞り込み", ...METRIC_HEAD]}
            textColumns={3}
          />
          <tbody>
            {rows.map(({ row, group }) => (
              <tr
                key={`${row.day}|${row.accountId}|${row.utmCampaign ?? ""}`}
                className="group hover:bg-[var(--nb-surface-2)]"
              >
                <th scope="row" className={`${TABLE_FIRST} tabular-nums`}>
                  {formatNumbersDay(row.day)}
                </th>
                <td className={TEXT_CELL}>
                  <AccountLink accountId={group.accountId} label={group.label} />
                </td>
                <td className={TEXT_CELL}>
                  <PostCell row={row} />
                </td>
                <td className={`${TEXT_CELL} text-[var(--nb-text-2)]`}>
                  {targetingLabel(row.targeting)}
                </td>
                {row.site ? (
                  <MetricCells totals={sumAdsRows([row])} strong={false} peakSpend={peak} />
                ) : (
                  <>
                    <td className={`${TABLE_CELL} font-semibold`}>
                      <MiniBar share={row.spend / peak}>{yen(Math.round(row.spend))}</MiniBar>
                    </td>
                    <td
                      colSpan={METRIC_HEAD.length - 1}
                      className={`${TEXT_CELL} text-[var(--nb-text-3)]`}
                    >
                      投稿のリンクがまだ読めていないため、サイトの数字とつなげていません
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

function UnmatchedTable({ data }: { data: AdsPayload }) {
  return (
    <Section
      title="広告につながらなかったX広告の流入"
      plain
      hint="サイトではX広告から来たと数えたものの、保存している広告の投稿のリンク（utm_campaign）と一致しなかった人です。古い投稿・名前のないリンク・保存していないアカウントからの流入が入ります。"
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-max border-separate border-spacing-0 text-base">
          <TableHead
            labels={["日付", "utm_campaign", "診断", "買い切り", "純売上"]}
            textColumns={1}
          />
          <tbody>
            {data.unmatched.map((item) => (
              <tr
                key={`${item.day}|${item.campaign}`}
                className="group hover:bg-[var(--nb-surface-2)]"
              >
                <th scope="row" className={`${TABLE_FIRST} tabular-nums`}>
                  {formatNumbersDay(item.day)}
                </th>
                <td className={TEXT_CELL}>{item.campaign || "名前なし"}</td>
                <td className={TABLE_CELL}>{numberFormat.format(item.diagnosers)}</td>
                <td className={`${TABLE_CELL} ${quiet(item.purchasersFull)}`}>
                  {numberFormat.format(item.purchasersFull)}
                </td>
                <td className={`${TABLE_CELL} ${quiet(item.net)}`}>{yen(item.net)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
