"use client";

// 属性 (年代・性別)。期間内に診断した人を、年代別・性別・流入別・キャンペーン別に見る。
//   * 年代・性別は、診断の最後に任意で聞いた答え (2026-11-25 の夜から保存。選べるのは翌 26 日から)。
//   * 購入・友達の回答は「その期間に診断した人が、いままでに」の数。新しい日ほど、あとから増える。
//   * DB からは 年代 × 性別 × 流入 × キャンペーン の升目で受け取り、ここで足し直す
//     (流入の絞り込みを変えても、取り直さない)。
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  formatNumbersDay,
  isValidNumbersDay,
  ratio,
  shiftNumbersDay,
  todayInJst,
} from "@/lib/internal-numbers";
import {
  DEMOGRAPHICS_AGES,
  DEMOGRAPHICS_EARLIEST_DAY,
  DEMOGRAPHICS_GENDERS,
  DEMOGRAPHICS_MAX_DAYS,
  DEMOGRAPHICS_SOURCES,
  demographicsSpanDays,
  filterDemographics,
  groupDemographics,
  sumDemographics,
  type DemographicsCell,
  type DemographicsFilter,
  type DemographicsPayload,
  type DemographicsTotals,
} from "@/lib/internal-numbers-demographics";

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
type Preset = "yesterday" | "week" | "all";

interface Range {
  from: string;
  to: string;
}

const unitYen = (value: number | null) =>
  value === null ? "–" : `¥${value.toFixed(2)}`;

// この人数に満たないキャンペーンは「そのほか」にまとめる (数人の差で率が大きく動くため)。
const CAMPAIGN_MIN_PEOPLE = 100;

/* ------------------------------------------------------------------ 取得 */

async function fetchDemographics(
  range: Range,
): Promise<DemographicsPayload | "not_installed"> {
  const response = await fetch(
    `/api/internal/numbers/demographics?from=${range.from}&to=${range.to}`,
    { cache: "no-store", credentials: "same-origin" },
  );
  if (response.status === 503) {
    const body = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    if (body?.error === "demographics_not_installed") return "not_installed";
  }
  if (!response.ok) throw new Error(`demographics ${response.status}`);
  return (await response.json()) as DemographicsPayload;
}

/** 期間を、保存し始めた日〜今日・上限の日数に収める。 */
function clampRange(range: Range, today: string): Range {
  const to = range.to > today ? today : range.to;
  let from =
    range.from < DEMOGRAPHICS_EARLIEST_DAY
      ? DEMOGRAPHICS_EARLIEST_DAY
      : range.from;
  if (from > to) from = to;
  const earliest = shiftNumbersDay(to, -(DEMOGRAPHICS_MAX_DAYS - 1));
  return { from: from < earliest ? earliest : from, to };
}

function presetRange(preset: Preset, today: string): Range {
  const yesterday = shiftNumbersDay(today, -1);
  if (preset === "yesterday") {
    return clampRange({ from: yesterday, to: yesterday }, today);
  }
  if (preset === "week") {
    return clampRange({ from: shiftNumbersDay(today, -6), to: today }, today);
  }
  return clampRange({ from: DEMOGRAPHICS_EARLIEST_DAY, to: today }, today);
}

/* ------------------------------------------------------------------ 本体 */

export function NumbersDemographics() {
  const { theme, toggleTheme } = useNumbersTheme();
  // null は、まだ決めていない (描画後に、URL の ?from=&to= か直近 7 日に決める)。
  const [range, setRange] = useState<Range | null>(null);
  const [data, setData] = useState<DemographicsPayload | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [filter, setFilter] = useState<DemographicsFilter>("all");
  // 押して選んだ期間のボタン。日付を自分で選んだときは null (どれも選ばれていない見た目にする)。
  const [preset, setPreset] = useState<Preset | null>(null);
  const latest = useRef(0);

  const load = useCallback(async (target: Range) => {
    const request = ++latest.current;
    try {
      const payload = await fetchDemographics(target);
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
    // 開き直しても同じ期間が出るよう、URL に残す (ページは移らない)。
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
        current="demographics"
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
            min={DEMOGRAPHICS_EARLIEST_DAY}
            max={today}
            onPick={(value) =>
              show(
                { from: value, to: value > shown.to ? value : shown.to },
                null,
              )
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
            min={DEMOGRAPHICS_EARLIEST_DAY}
            max={today}
            onPick={(value) =>
              show(
                { from: value < shown.from ? value : shown.from, to: value },
                null,
              )
            }
            className={dateClass}
          />
        </div>
      </NumbersHeader>

      <div className={`grid gap-12 pt-6 sm:pt-7 xl:gap-14 ${NUMBERS_GUTTER}`}>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <Segmented
            label="期間"
            value={preset ?? ("custom" as Preset)}
            onChange={(value) => show(presetRange(value, today), value)}
            options={[
              { value: "yesterday", label: "昨日" },
              { value: "week", label: "直近7日" },
              { value: "all", label: "すべて" },
            ]}
          />
          <div className="max-w-full overflow-x-auto">
            <Segmented
              label="流入で絞る"
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: "すべての流入" },
                { value: "x", label: "X広告" },
                { value: "nonad", label: "広告以外" },
                { value: "friend", label: "友達の招待" },
              ]}
            />
          </div>
        </div>

        {status === "not_installed" && (
          <p
            role="alert"
            className="rounded-xl bg-[var(--nb-surface-2)] px-5 py-5 text-base leading-relaxed"
          >
            属性を出すための準備（データベースへのSQLの追加）が、まだ済んでいません。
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
        {loading && !data && <DemographicsSkeleton />}

        {data && status === "ready" && (
          <DemographicsBody data={data} filter={filter} />
        )}
      </div>
      <ThemeToggle theme={theme} onToggle={toggleTheme} variant="wide" />
    </main>
  );
}

function DemographicsSkeleton() {
  const block = "rounded-xl bg-[var(--nb-surface-2)]";
  return (
    <div aria-hidden className="grid animate-pulse gap-10">
      <div className="grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className={`${block} h-20`} />
        ))}
      </div>
      <div className={`${block} h-80`} />
      <div className={`${block} h-56`} />
    </div>
  );
}

/* ------------------------------------------------------------------ 中身 */

const FILTER_LABEL: Record<DemographicsFilter, string> = {
  all: "",
  x: "X広告から来た人だけ",
  nonad: "広告以外から来た人だけ",
  friend: "友達の招待から来た人だけ",
};

function DemographicsBody({
  data,
  filter,
}: {
  data: DemographicsPayload;
  filter: DemographicsFilter;
}) {
  const cells = useMemo(
    () => filterDemographics(data.cells, filter),
    [data.cells, filter],
  );
  const total = useMemo(() => sumDemographics(cells), [cells]);
  const byAge = useMemo(
    () => groupDemographics(cells, (cell) => cell.age),
    [cells],
  );
  const byGender = useMemo(
    () => groupDemographics(cells, (cell) => cell.gender),
    [cells],
  );
  // 流入別・キャンペーン別は、上の絞り込みに関係なく全員で出す。
  const bySource = useMemo(
    () => groupDemographics(data.cells, (cell) => cell.source),
    [data.cells],
  );
  const campaigns = useMemo(() => campaignRows(data.cells), [data.cells]);

  if (data.cells.length === 0) {
    return (
      <p className="py-12 text-center text-base text-[var(--nb-text-2)]">
        この期間に診断した人は、まだいません
      </p>
    );
  }

  const includesToday = data.to >= data.today;
  const answered = total.teens + total.twenties + total.older;
  const days = demographicsSpanDays(data.from, data.to);
  const tiles = [
    {
      label: "診断した人",
      value: numberFormat.format(total.diagnosers),
      note: `${days} 日分${includesToday ? "（今日の途中までを含む）" : ""}`,
    },
    {
      label: "年代を答えた人",
      value: percent(ratio(answered, total.diagnosers)),
      note: `${numberFormat.format(answered)} 人`,
    },
    {
      label: "課金率",
      value: percent(ratio(total.purchasersFull, total.diagnosers), 2),
      note: `買い切り ${numberFormat.format(total.purchasersFull)}`,
    },
    {
      label: "1人あたり売上",
      value: unitYen(ratio(total.net, total.diagnosers)),
      note: `純売上 ${yen(total.net)}`,
    },
  ];
  const cohortHint =
    "その期間に診断した人が、いままでに買った・友達の回答をもらった数です。買った日や回答が届いた日は問いません。新しい日ほど、あとから増えます";

  return (
    <>
      <Section title="期間の合計" note={FILTER_LABEL[filter] || undefined}>
        <dl className="grid grid-cols-2 gap-x-8 gap-y-8 pt-6 md:grid-cols-4">
          {tiles.map((tile) => (
            <div key={tile.label} className="min-w-0">
              <dt className="text-sm text-[var(--nb-text-2)]">{tile.label}</dt>
              <dd className="mt-1">
                <span className="block whitespace-nowrap text-[1.625rem] font-semibold leading-[1.2] tracking-[-0.025em] tabular-nums lg:text-[1.875rem] xl:text-[2.125rem]">
                  {tile.value}
                </span>
                <div className="mt-1 min-h-5 text-sm leading-snug tabular-nums text-[var(--nb-text-3)]">
                  {tile.note}
                </div>
              </dd>
            </div>
          ))}
        </dl>
      </Section>

      <SegmentTable
        title="年代別"
        hint={`年代は、診断の最後に任意で聞いた答えです。${cohortHint}`}
        note={FILTER_LABEL[filter] || undefined}
        firstLabel="年代"
        total={total}
        rows={DEMOGRAPHICS_AGES.map((age) => ({
          key: age.key || "none",
          label: age.label,
          totals: byAge.get(age.key) ?? null,
        }))}
      />
      <SegmentTable
        title="性別"
        hint={`性別は、診断の最後に任意で聞いた答えです。${cohortHint}`}
        note={FILTER_LABEL[filter] || undefined}
        firstLabel="性別"
        total={total}
        rows={DEMOGRAPHICS_GENDERS.map((gender) => ({
          key: gender.key || "none",
          label: gender.label,
          totals: byGender.get(gender.key) ?? null,
        }))}
      />
      <MixTable
        title="流入別の年代"
        hint={`流入ごとに、どの年代が来ているかです。10代・20代・30代以上の割合は、年代を答えた人の中での割合です。「友達の招待」は招待リンクから来た人、「直接・不明」は流入元が空欄の人です。上の「流入で絞る」に関係なく、全員で出しています。${cohortHint}`}
        firstLabel="流入"
        rows={DEMOGRAPHICS_SOURCES.map((source) => ({
          key: source.key,
          label: source.label,
          totals: bySource.get(source.key) ?? null,
        }))}
        emptyText="この期間に診断した人は、まだいません"
      />
      <MixTable
        title="X広告のキャンペーン別の年代"
        hint={`X広告から来た人を、キャンペーン（リンクに付けた名前）ごとに分けたものです。10代・20代・30代以上の割合は、年代を答えた人の中での割合です。${CAMPAIGN_MIN_PEOPLE}人に満たないキャンペーンは「そのほか」にまとめています。${cohortHint}`}
        firstLabel="キャンペーン"
        rows={campaigns}
        emptyText="この期間に、X広告から診断した人はいません"
      />
    </>
  );
}

interface Row {
  key: string;
  label: string;
  /** null は、その区分の人がいない。 */
  totals: DemographicsTotals | null;
}

/** X 広告の升目をキャンペーンごとに足し、人数の多い順に並べる。少ないものは 1 行にまとめる。 */
function campaignRows(cells: DemographicsCell[]): Row[] {
  const x = cells.filter((cell) => cell.source === "x");
  const groups = [...groupDemographics(x, (cell) => cell.campaign).entries()]
    .map(([campaign, totals]) => ({ campaign, totals }))
    .sort(
      (a, b) =>
        b.totals.diagnosers - a.totals.diagnosers ||
        a.campaign.localeCompare(b.campaign),
    );
  const large = groups.filter(
    (group) => group.totals.diagnosers >= CAMPAIGN_MIN_PEOPLE,
  );
  const smallNames = new Set(
    groups
      .filter((group) => group.totals.diagnosers < CAMPAIGN_MIN_PEOPLE)
      .map((group) => group.campaign),
  );
  const rows: Row[] = large.map((group) => ({
    key: group.campaign || "(none)",
    label: group.campaign || "名前なし",
    totals: group.totals,
  }));
  if (smallNames.size > 0) {
    rows.push({
      key: "(small)",
      label: `そのほか（${smallNames.size}本）`,
      totals: sumDemographics(
        x.filter((cell) => smallNames.has(cell.campaign)),
      ),
    });
  }
  return rows;
}

/* ------------------------------------------------------------------ 表 */

/** 0 の値は薄くする (表の中で、意味のある数字だけが目に入るように)。 */
const quiet = (value: number | null | undefined) =>
  value === 0 ? "text-[var(--nb-faint)]" : "";

// 「月の推移」の表と同じ形。枠や見出しの地色は使わず、行の下の細い線だけで区切る。
const TABLE_CELL =
  "whitespace-nowrap border-b border-[var(--nb-border)] px-3 py-[11px] text-right tabular-nums last:pr-0";
const TABLE_FIRST =
  "sticky left-0 whitespace-nowrap border-b border-[var(--nb-border)] bg-[var(--nb-bg)] py-[11px] pl-0 pr-3 text-left font-medium tabular-nums group-hover:bg-[var(--nb-surface-2)]";
const TABLE_HEAD =
  "whitespace-nowrap border-b border-[var(--nb-border)] bg-[var(--nb-bg)] px-3 py-2.5 text-[13px] font-medium text-[var(--nb-text-3)] last:pr-0";

function TableHead({ labels }: { labels: string[] }) {
  return (
    <thead>
      <tr>
        {labels.map((label, index) => (
          <th
            key={label}
            scope="col"
            className={`${TABLE_HEAD} ${
              index === 0 ? "sticky left-0 z-[1] pl-0 text-left" : "text-right"
            }`}
          >
            {label}
          </th>
        ))}
      </tr>
    </thead>
  );
}

const none = <span className="text-[var(--nb-faint)]">–</span>;

/** 年代別・性別の表。いちばん上に合計、その下に区分ごとの行。 */
function SegmentTable({
  title,
  hint,
  note,
  firstLabel,
  total,
  rows,
}: {
  title: string;
  hint: string;
  note?: string;
  firstLabel: string;
  total: DemographicsTotals;
  rows: Row[];
}) {
  const head = [
    firstLabel,
    "人数",
    "構成比",
    "買い切り",
    "課金率",
    "1人あたり売上",
    "純売上",
    "売上の構成比",
    "友達の回答あり",
    "2人以上",
  ];
  const shown = rows.filter((row) => row.totals && row.totals.diagnosers > 0);
  const peakPeople = Math.max(
    1,
    ...shown.map((row) => row.totals?.diagnosers ?? 0),
  );
  const peakPer = Math.max(
    0.01,
    ...shown.map((row) =>
      row.totals ? (ratio(row.totals.net, row.totals.diagnosers) ?? 0) : 0,
    ),
  );
  const line = (
    row: Row,
    totals: DemographicsTotals,
    isTotal: boolean,
  ): React.ReactNode => {
    const per = ratio(totals.net, totals.diagnosers);
    const strong = isTotal ? "font-semibold" : "";
    return (
      <tr
        key={row.key}
        className={`group ${isTotal ? "" : "hover:bg-[var(--nb-surface-2)]"}`}
      >
        <th scope="row" className={`${TABLE_FIRST} ${strong}`}>
          {row.label}
        </th>
        <td className={`${TABLE_CELL} font-semibold`}>
          {isTotal ? (
            numberFormat.format(totals.diagnosers)
          ) : (
            <MiniBar share={totals.diagnosers / peakPeople}>
              {numberFormat.format(totals.diagnosers)}
            </MiniBar>
          )}
        </td>
        <td className={`${TABLE_CELL} ${strong}`}>
          {percent(ratio(totals.diagnosers, total.diagnosers))}
        </td>
        <td
          className={`${TABLE_CELL} ${strong} ${quiet(totals.purchasersFull)}`}
        >
          {numberFormat.format(totals.purchasersFull)}
        </td>
        <td
          className={`${TABLE_CELL} ${strong} ${quiet(totals.purchasersFull)}`}
        >
          {percent(ratio(totals.purchasersFull, totals.diagnosers), 2)}
        </td>
        <td className={`${TABLE_CELL} font-semibold ${quiet(totals.net)}`}>
          {isTotal || per === null ? (
            unitYen(per)
          ) : (
            <MiniBar share={per / peakPer}>{unitYen(per)}</MiniBar>
          )}
        </td>
        <td className={`${TABLE_CELL} ${strong} ${quiet(totals.net)}`}>
          {yen(totals.net)}
        </td>
        <td className={`${TABLE_CELL} ${strong} ${quiet(totals.net)}`}>
          {percent(ratio(totals.net, total.net))}
        </td>
        <td className={`${TABLE_CELL} ${strong} ${quiet(totals.friendOwners)}`}>
          {percent(ratio(totals.friendOwners, totals.diagnosers))}
        </td>
        <td
          className={`${TABLE_CELL} ${strong} ${quiet(totals.friendOwners2)}`}
        >
          {percent(ratio(totals.friendOwners2, totals.diagnosers))}
        </td>
      </tr>
    );
  };
  return (
    <Section title={title} plain hint={hint} note={note}>
      {shown.length === 0 ? (
        <p className="py-12 text-center text-base text-[var(--nb-text-2)]">
          この条件に当てはまる人は、まだいません
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-max border-separate border-spacing-0 text-base">
            <TableHead labels={head} />
            <tbody>
              {line(
                { key: "(total)", label: "合計", totals: total },
                total,
                true,
              )}
              {shown.map((row) =>
                row.totals ? line(row, row.totals, false) : null,
              )}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}

/** 流入別・キャンペーン別の表。その行の人たちの年代の割合と、課金・友達の回答を並べる。 */
function MixTable({
  title,
  hint,
  firstLabel,
  rows,
  emptyText,
}: {
  title: string;
  hint: string;
  firstLabel: string;
  rows: Row[];
  emptyText: string;
}) {
  const head = [
    firstLabel,
    "人数",
    "10代",
    "20代",
    "30代以上",
    "買い切り",
    "課金率",
    "1人あたり売上",
    "友達の回答あり",
  ];
  const shown = rows.filter((row) => row.totals && row.totals.diagnosers > 0);
  const peakPeople = Math.max(
    1,
    ...shown.map((row) => row.totals?.diagnosers ?? 0),
  );
  return (
    <Section title={title} plain hint={hint}>
      {shown.length === 0 ? (
        <p className="py-12 text-center text-base text-[var(--nb-text-2)]">
          {emptyText}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-max border-separate border-spacing-0 text-base">
            <TableHead labels={head} />
            <tbody>
              {shown.map((row) => {
                const totals = row.totals;
                if (!totals) return null;
                const answered = totals.teens + totals.twenties + totals.older;
                const share = (people: number) =>
                  answered > 0 ? percent(people / answered) : none;
                return (
                  <tr
                    key={row.key}
                    className="group hover:bg-[var(--nb-surface-2)]"
                  >
                    <th scope="row" className={TABLE_FIRST}>
                      {row.label}
                    </th>
                    <td className={`${TABLE_CELL} font-semibold`}>
                      <MiniBar share={totals.diagnosers / peakPeople}>
                        {numberFormat.format(totals.diagnosers)}
                      </MiniBar>
                    </td>
                    <td className={TABLE_CELL}>{share(totals.teens)}</td>
                    <td className={`${TABLE_CELL} font-semibold`}>
                      {share(totals.twenties)}
                    </td>
                    <td className={TABLE_CELL}>{share(totals.older)}</td>
                    <td
                      className={`${TABLE_CELL} ${quiet(totals.purchasersFull)}`}
                    >
                      {numberFormat.format(totals.purchasersFull)}
                    </td>
                    <td
                      className={`${TABLE_CELL} ${quiet(totals.purchasersFull)}`}
                    >
                      {percent(
                        ratio(totals.purchasersFull, totals.diagnosers),
                        2,
                      )}
                    </td>
                    <td
                      className={`${TABLE_CELL} font-semibold ${quiet(totals.net)}`}
                    >
                      {unitYen(ratio(totals.net, totals.diagnosers))}
                    </td>
                    <td
                      className={`${TABLE_CELL} ${quiet(totals.friendOwners)}`}
                    >
                      {percent(ratio(totals.friendOwners, totals.diagnosers))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}
