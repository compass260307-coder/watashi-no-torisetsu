"use client";

// 広告のアカウント詳細。アカウント 1 つを、日別の推移・時間別 (期間の合計)・日 × 時間の CPA の升目で見る。
//   * 時間は日本時間。X の数字は配信の時刻、サイトの数字は診断を終えた時刻で数える (少しずれる)。
//   * CPA の升目は、月の推移と共通の目標 より安いほど緑、高いほど赤。診断が少ない升は薄くする。
import Link from "next/link";
import { KGI_DAILY_KPI_TARGETS } from "@/lib/internal-numbers-kgi";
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
  type AdsAccountPayload,
  type AdsHourCell,
} from "@/lib/internal-numbers-ads";

import {
  AdsOverview,
  COHORT_HINT,
  METRIC_HEAD,
  METRIC_HINT,
  MetricCells,
  PostCell,
  TABLE_FIRST,
  unitYen,
  TEXT_CELL,
  TableHead,
} from "./NumbersAds";
import {
  DateButton,
  NUMBERS_GUTTER,
  NUMBERS_MAIN,
  NUMBERS_THEMES,
  NumbersHeader,
  OUTLINE_BUTTON,
  Section,
  Segmented,
  ThemeToggle,
  numberFormat,
  yen,
} from "./numbers-ui";
import { useNumbersTheme } from "./use-numbers-theme";

type Status = "loading" | "ready" | "error" | "not_found";
type Preset = "three" | "week" | "two_weeks";

interface Range {
  from: string;
  to: string;
}

/** CPA の目標 (円)。升目の色の基準。 */
const TARGET_CPA = KGI_DAILY_KPI_TARGETS.cpaAd.target;
/** 升目で、これより診断が少ないときは色を薄くする (数件の差で大きく動くため)。 */
const CELL_MIN_DIAGNOSES = 10;

async function fetchAccount(
  id: string,
  range: Range,
): Promise<AdsAccountPayload | "not_found"> {
  const response = await fetch(
    `/api/internal/numbers/ads/account?id=${encodeURIComponent(id)}&from=${range.from}&to=${range.to}`,
    { cache: "no-store", credentials: "same-origin" },
  );
  if (response.status === 404) return "not_found";
  if (!response.ok) throw new Error(`ads account ${response.status}`);
  return (await response.json()) as AdsAccountPayload;
}

function clampRange(range: Range, today: string): Range {
  const to = range.to > today ? today : range.to;
  let from = range.from < ADS_EARLIEST_DAY ? ADS_EARLIEST_DAY : range.from;
  if (from > to) from = to;
  const earliest = shiftNumbersDay(to, -(ADS_MAX_DAYS - 1));
  return { from: from < earliest ? earliest : from, to };
}

function presetRange(preset: Preset, today: string): Range {
  const span = preset === "three" ? 2 : preset === "week" ? 6 : 13;
  return clampRange({ from: shiftNumbersDay(today, -span), to: today }, today);
}

export function NumbersAdsAccount({ accountId }: { accountId: string }) {
  const { theme, toggleTheme } = useNumbersTheme();
  const [range, setRange] = useState<Range | null>(null);
  const [data, setData] = useState<AdsAccountPayload | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [preset, setPreset] = useState<Preset | null>(null);
  const latest = useRef(0);

  const load = useCallback(
    async (target: Range) => {
      const request = ++latest.current;
      try {
        const payload = await fetchAccount(accountId, target);
        if (request !== latest.current) return;
        if (payload === "not_found") {
          setStatus("not_found");
          return;
        }
        setData(payload);
        setStatus("ready");
      } catch {
        if (request === latest.current) setStatus("error");
      }
    },
    [accountId],
  );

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
        : presetRange("week", today);
      setRange(target);
      if (!asked) setPreset("week");
      await load(target);
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

  const today = todayInJst();
  const shown = range ?? presetRange("week", today);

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
        <div className="grid gap-4">
          <Link
            href={`/internal/numbers/ads?from=${shown.from}&to=${shown.to}`}
            className="w-fit text-sm text-[var(--nb-text-2)] hover:text-[var(--nb-text)]"
          >
            ← すべてのアカウント
          </Link>
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h2 className="text-2xl font-bold tracking-[-0.01em]">
              {data?.account.name.split("|")[0].trim() || "アカウント"}
            </h2>
            {data && (
              <span className="text-sm text-[var(--nb-text-3)]">
                {[data.account.code, ...data.account.utmCampaigns]
                  .filter(Boolean)
                  .join("・")}
              </span>
            )}
          </div>
          <Segmented
            label="期間"
            value={preset ?? ("custom" as Preset)}
            onChange={(value) => show(presetRange(value, today), value)}
            options={[
              { value: "three", label: "直近3日" },
              { value: "week", label: "直近7日" },
              { value: "two_weeks", label: "直近14日" },
            ]}
          />
        </div>

        {status === "not_found" && (
          <p className="rounded-xl bg-[var(--nb-surface-2)] px-5 py-5 text-base leading-relaxed">
            このアカウントの広告の数字は、まだ保存されていません。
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
        {loading && !data && (
          <div aria-hidden className="grid animate-pulse gap-10">
            <div className="h-20 rounded-xl bg-[var(--nb-surface-2)]" />
            <div className="h-72 rounded-xl bg-[var(--nb-surface-2)]" />
          </div>
        )}
        {data && status === "ready" && <AccountBody data={data} />}
      </div>
      <ThemeToggle theme={theme} onToggle={toggleTheme} variant="wide" />
    </main>
  );
}

/* ------------------------------------------------------------------ 中身 */

export function AccountBody({ data }: { data: AdsAccountPayload }) {
  const total = useMemo(() => sumAdsRows(data.days), [data.days]);
  const byHour = useMemo(() => {
    const map = new Map<number, AdsHourCell[]>();
    for (const cell of data.hours) {
      const list = map.get(cell.hour) ?? [];
      list.push(cell);
      map.set(cell.hour, list);
    }
    return map;
  }, [data.hours]);

  if (data.days.length === 0) {
    return (
      <p className="py-12 text-center text-base text-[var(--nb-text-2)]">
        この期間に、このアカウントの広告は配信されていません
      </p>
    );
  }

  const hourOrder = Array.from({ length: 24 }, (_, i) => (i + 6) % 24);
  const peakHourSpend = Math.max(
    1,
    ...hourOrder.map((hour) => sumAdsRows(byHour.get(hour) ?? []).spend),
  );
  const days = [...data.days].sort((a, b) => b.day.localeCompare(a.day));
  const peakDaySpend = Math.max(1, ...days.map((row) => row.spend));

  return (
    <>
      <AdsOverview total={total} includesToday={data.to >= data.today} accountDays={data.days.length} />

      <CpaGrid data={data} />

      <Section
        title="時間別"
        plain
        hint={`期間の合計を、日本時間の1時間ごとに分けたものです。Xの数字は配信の時刻、サイトの数字は診断を終えた時刻で数えるので、少しずれます。${METRIC_HINT}${COHORT_HINT}`}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-max border-separate border-spacing-0 text-base">
            <TableHead labels={["時", ...METRIC_HEAD]} />
            <tbody>
              {hourOrder.map((hour) => {
                const cells = byHour.get(hour) ?? [];
                const totals = sumAdsRows(cells);
                return (
                  <tr key={hour} className="group hover:bg-[var(--nb-surface-2)]">
                    <th scope="row" className={`${TABLE_FIRST} tabular-nums`}>
                      {hour}時
                    </th>
                    <MetricCells totals={totals} strong={false} peakSpend={peakHourSpend} />
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>

      <Section
        title="日別"
        plain
        hint={`このアカウントは1日に1本の投稿を、1つの絞り込みで出しています。${METRIC_HINT}${COHORT_HINT}`}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-max border-separate border-spacing-0 text-base">
            <TableHead labels={["日付", "投稿", "絞り込み", ...METRIC_HEAD]} textColumns={2} />
            <tbody>
              {days.map((row) => (
                <tr key={`${row.day}|${row.utmCampaign ?? ""}`} className="group hover:bg-[var(--nb-surface-2)]">
                  <th scope="row" className={`${TABLE_FIRST} tabular-nums`}>
                    {formatNumbersDay(row.day)}
                  </th>
                  <td className={TEXT_CELL}>
                    <PostCell row={row} />
                  </td>
                  <td className={`${TEXT_CELL} text-[var(--nb-text-2)]`}>
                    {targetingLabel(row.targeting)}
                  </td>
                  <MetricCells totals={sumAdsRows([row])} strong={false} peakSpend={peakDaySpend} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </>
  );
}

/** 日 × 時間の CPA の升目。目標より安いほど緑、高いほど赤。 */
function CpaGrid({ data }: { data: AdsAccountPayload }) {
  const [period, setPeriod] = useState("all");
  const [selected, setSelected] = useState<string | null>(null);
  const hourOrder = Array.from({ length: 24 }, (_, i) => (i + 6) % 24);
  const visibleHours = period === "all" ? hourOrder
    : hourOrder.filter(hour => Math.floor(hour / 6) === Number(period));
  const daysList = [...new Set(data.hours.map((cell) => cell.day))].sort((a, b) =>
    b.localeCompare(a),
  );
  const cellMap = new Map(data.hours.map((cell) => [`${cell.day}|${cell.hour}`, cell]));
  const picked = selected ? cellMap.get(selected) : undefined;
  const pickedTotals = picked ? sumAdsRows([picked]) : null;
  const color = (cpa: number | null, diagnoses: number) => {
    if (cpa === null) return "transparent";
    // 目標の半分〜2 倍を、緑〜赤に。診断が少ない升は薄く。
    const strength = Math.min(1, Math.abs(Math.log2(cpa / TARGET_CPA)));
    const alpha = Math.round((diagnoses >= CELL_MIN_DIAGNOSES ? 38 : 14) * strength);
    const base = cpa <= TARGET_CPA ? "var(--nb-up)" : "var(--nb-down)";
    return `color-mix(in srgb, ${base} ${alpha}%, transparent)`;
  };
  return (
    <Section
      id="ads-hours"
      title="時間帯別のCPA"
      note={`3月末の目標 ¥${TARGET_CPA.toFixed(2)}以内（日本時間）`}
      plain
      hint={`升の数字は、その時間のCPA（広告費 ÷ サイトで数えた診断）です。目標の¥${TARGET_CPA}より安いほど緑、高いほど赤で塗っています。診断が${CELL_MIN_DIAGNOSES}件に満たない升は色を薄くしています。サイトの数字は診断を終えた時刻で数えるので、配信の時刻と少しずれます。`}
    >
      <div className="mt-2 max-w-full overflow-x-auto">
        <Segmented
          label="表示する時間帯"
          value={period}
          onChange={(next) => { setPeriod(next); setSelected(null); }}
          options={[
            { value: "all", label: "全日" },
            { value: "1", label: "朝" },
            { value: "2", label: "昼" },
            { value: "3", label: "夜" },
            { value: "0", label: "深夜" },
          ]}
        />
      </div>
      <p aria-live="polite" className="my-3 text-sm leading-6 text-[var(--nb-text-2)]">
        {picked && pickedTotals
          ? `${formatNumbersDay(picked.day)} ${picked.hour}時台　広告費 ${yen(pickedTotals.spend)}　診断 ${picked.site ? numberFormat.format(pickedTotals.diagnosers) + "件" : "未確認"}　CPA ${unitYen(adsRates(pickedTotals).cpa)}`
          : "金額を押すと、その時間の広告費と診断数が分かります。"}
      </p>
      <div key={period} className="overflow-x-auto">
        <table className={`border-separate border-spacing-0 text-xs sm:text-[13px] ${period === "all" ? "" : "w-full sm:w-auto"}`}>
          <thead>
            <tr>
              <th className="sticky left-0 z-[1] bg-[var(--nb-bg)] py-2 pr-3 text-left font-medium text-[var(--nb-text-3)]">
                日付
              </th>
              {visibleHours.map((hour) => (
                <th
                  key={hour}
                  scope="col"
                  className="px-1 py-2 text-center font-medium tabular-nums text-[var(--nb-text-3)]"
                >
                  {hour}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {daysList.map((day) => (
              <tr key={day}>
                <th
                  scope="row"
                  className="sticky left-0 whitespace-nowrap bg-[var(--nb-bg)] py-1 pr-3 text-left font-medium tabular-nums"
                >
                  {formatNumbersDay(day)}
                </th>
                {visibleHours.map((hour) => {
                  const cell = cellMap.get(`${day}|${hour}`);
                  const totals = cell ? sumAdsRows([cell]) : null;
                  const cpa = totals ? adsRates(totals).cpa : null;
                  const diagnoses = totals?.diagnosers ?? 0;
                  return (
                    <td
                      key={hour}
                      title={
                        totals
                          ? `${hour}時 広告費 ${yen(Math.round(totals.spend))}・診断 ${diagnoses}`
                          : undefined
                      }
                      className="min-w-10 border border-[var(--nb-bg)] text-center tabular-nums sm:min-w-[3.25rem]"
                      style={{ background: color(cpa, diagnoses) }}
                    >
                      {cell ? (
                        <button
                          type="button"
                          className="min-h-11 w-full px-0.5 aria-pressed:ring-2 aria-pressed:ring-inset aria-pressed:ring-[var(--nb-accent)]"
                          aria-label={`${formatNumbersDay(day)} ${hour}時台 CPA ${unitYen(cpa)}`}
                          aria-pressed={selected === `${day}|${hour}`}
                          onClick={() => setSelected(`${day}|${hour}`)}
                        >
                          {cpa === null ? "–" : cpa.toFixed(2)}
                        </button>
                      ) : <span className="text-[var(--nb-faint)]">–</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
