"use client";

// KGI (診断 1 件あたりの利益と、その内訳) を目標と並べて出す。目標は
// src/lib/internal-numbers-kgi.ts。届いている数字は緑、届いていない数字は赤。
// 推定 (配信計画・概算の単価) を含む数字は色を付けない (推定を確かな結果に見せない)。
import type { ReactNode } from "react";

import {
  costUntil,
  economics,
  formatNumbersDay,
  serverCostFixedEstimate,
  type HeadlineKey,
  type NumbersCosts,
  type NumbersPayload,
} from "@/lib/internal-numbers";
import {
  KGI_DAILY_DIAGNOSES_TARGET,
  KGI_DEFINITIONS,
  kgiEstimated,
  kgiMet,
  kgiPerDiagnosis,
  kgiProfitMilestone,
  type KgiDefinition,
  type KgiEstimates,
  type KgiTotals,
  type KgiValues,
} from "@/lib/internal-numbers-kgi";

import { InfoTip, Section, numberFormat } from "./numbers-ui";

const unitYen = (value: number) =>
  `${value < 0 ? "−" : ""}¥${Math.abs(value).toFixed(2)}`;

/** 1 日の診断数。partial は、まだ途中の日 (今日)。途中の数は目標と色で比べない。 */
export interface KgiVolume {
  label: string;
  value: number;
  partial: boolean;
  hint: string;
  compare: { label: string; value: number } | null;
}

export interface KgiCompare {
  label: string;
  values: KgiValues;
}

interface KgiCardProps {
  values: KgiValues | null;
  estimates: KgiEstimates;
  compare?: KgiCompare | null;
  volume?: KgiVolume | null;
  milestone?: { label: string; target: number } | null;
  partial?: boolean;
  note?: ReactNode;
  emptyText: string;
}

export function KgiCard({
  values,
  estimates,
  compare = null,
  volume = null,
  milestone = null,
  partial = false,
  note,
  emptyText,
}: KgiCardProps) {
  const [main, ...parts] = KGI_DEFINITIONS;
  return (
    <Section
      title="KGI"
      hint="目標は2027年3月末の値（2026年12月6日に決定）。利益は月ごとの目安とも比べます（12月¥1.81・1月¥2.20・2月¥2.60・3月¥3.00）。金額は診断1件あたりで、費用は「以内」が目標です。"
      note={note}
    >
      <div className="grid gap-x-10 gap-y-7 pt-5 xl:grid-cols-[auto_1fr] xl:items-start">
        <div className="grid grid-cols-2 gap-x-6 gap-y-7 xl:flex xl:gap-x-10">
          {values ? (
            <KgiTile
              definition={main}
              value={values[main.key]}
              estimated={kgiEstimated(main.key, estimates)}
              compare={compare ? { label: compare.label, value: compare.values[main.key] } : null}
              milestone={milestone}
              partial={partial}
              large
            />
          ) : null}
          {volume ? <VolumeTile volume={volume} /> : null}
        </div>
        {values ? (
          <dl className="grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3 xl:grid-cols-5">
            {parts.map((definition) => (
              <KgiTile
                key={definition.key}
                definition={definition}
                value={values[definition.key]}
                estimated={kgiEstimated(definition.key, estimates)}
                partial={partial}
                compare={
                  compare
                    ? { label: compare.label, value: compare.values[definition.key] }
                    : null
                }
              />
            ))}
          </dl>
        ) : (
          <p className="text-base leading-relaxed text-[var(--nb-text-2)]">
            {emptyText}
          </p>
        )}
      </div>
    </Section>
  );
}

/** 1 日の診断数。目標との差は、終わった日だけで色を付ける。 */
function VolumeTile({ volume }: { volume: KgiVolume }) {
  const target = KGI_DAILY_DIAGNOSES_TARGET;
  const met = volume.value >= target;
  const tone = volume.partial
    ? "var(--nb-text)"
    : met
      ? "var(--nb-up)"
      : "var(--nb-down)";
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-sm text-[var(--nb-text-2)]">
        {volume.label}
        <InfoTip text={volume.hint} />
      </dt>
      <dd className="mt-0.5">
        <span className="flex items-center gap-2">
          <span
            className="text-[2.25rem] font-semibold leading-[1.25] tracking-[-0.02em] tabular-nums xl:text-[2.75rem]"
            style={{ color: tone }}
          >
            {numberFormat.format(Math.round(volume.value))}
          </span>
          {volume.partial && (
            <span className="shrink-0 whitespace-nowrap rounded-[5px] bg-[var(--nb-surface-2)] px-1.5 py-0.5 text-[13px] leading-none text-[var(--nb-text-2)]">
              途中
            </span>
          )}
        </span>
        <span className="mt-0.5 flex flex-wrap gap-x-2 text-[13px] tabular-nums text-[var(--nb-text-3)]">
          <span className="whitespace-nowrap">
            3月 {numberFormat.format(target)}
          </span>
          <span className="whitespace-nowrap">
            {met
              ? "達成"
              : `あと ${numberFormat.format(Math.round(target - volume.value))}`}
          </span>
        </span>
        {volume.compare && (
          <span className="block text-[13px] tabular-nums text-[var(--nb-text-3)]">
            {volume.compare.label}{" "}
            <span className="text-[var(--nb-text)]">
              {numberFormat.format(Math.round(volume.compare.value))}
            </span>
          </span>
        )}
      </dd>
    </div>
  );
}

function KgiTile({
  definition,
  value,
  estimated,
  compare,
  milestone = null,
  partial,
  large = false,
}: {
  definition: KgiDefinition;
  value: number;
  estimated: boolean;
  compare: { label: string; value: number } | null;
  milestone?: { label: string; target: number } | null;
  partial: boolean;
  large?: boolean;
}) {
  const met = kgiMet({ target: milestone?.target ?? definition.target, better: definition.better }, value);
  const tone = partial || estimated ? "var(--nb-text)" : met ? "var(--nb-up)" : "var(--nb-down)";
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-sm text-[var(--nb-text-2)]">
        {definition.label}
        <InfoTip text={definition.hint} />
      </dt>
      <dd className="mt-0.5">
        <span className="flex items-center gap-2">
          <span
            className={`font-semibold leading-[1.25] tracking-[-0.02em] tabular-nums ${
              large ? "text-[1.875rem] sm:text-[2.25rem] xl:text-[2.75rem]" : "text-[1.5rem] xl:text-[1.625rem]"
            }`}
            style={{ color: tone }}
          >
            {unitYen(value)}
          </span>
          {estimated && (
            <span className="shrink-0 whitespace-nowrap rounded-[5px] bg-[var(--nb-surface-2)] px-1.5 py-0.5 text-[13px] leading-none text-[var(--nb-text-2)]">
              推定
            </span>
          )}
        </span>
        <KgiTargetLine
          label="3月末"
          target={definition.target}
          better={definition.better}
          value={value}
          partial={partial}
        />
        {milestone && <KgiTargetLine {...milestone} better={definition.better} value={value} partial={partial} />}
        {compare && (
          <span className="block text-[13px] tabular-nums text-[var(--nb-text-3)]">
            {compare.label}{" "}
            <span className="text-[var(--nb-text)]">{unitYen(compare.value)}</span>
          </span>
        )}
      </dd>
    </div>
  );
}

function KgiTargetLine({
  label,
  target,
  better,
  value,
  partial,
}: Pick<KgiDefinition, "label" | "target" | "better"> & { value: number; partial: boolean }) {
  return (
    <span className="mt-0.5 flex flex-wrap gap-x-2 text-[13px] tabular-nums text-[var(--nb-text-3)]">
      <span className="whitespace-nowrap">
        {label} {unitYen(target)}
        {better === "lower" ? " 以内" : ""}
      </span>
      {!partial && (
        <span className="whitespace-nowrap">
          {kgiMet({ target, better }, value) ? "達成" : `あと ${unitYen(Math.abs(target - value))}`}
        </span>
      )}
    </span>
  );
}

/** 1 日の数字の、選んだ日 (今日なら今の時刻まで) の合計。広告費が無い日は null。 */
function dayTotals(
  payload: NumbersPayload,
  which: "day" | "compare",
): { totals: KgiTotals; estimates: KgiEstimates } | null {
  const { meta, costs, settings } = payload;
  if (!costs || !settings) return null;
  if (which === "compare" && meta.compare_pending) return null;
  const amounts = which === "day" ? payload.day.until_cut : payload.compare.until_cut;
  const dayCosts: NumbersCosts = which === "day" ? costs.day : costs.compare;
  const untilHours = meta.is_today ? meta.elapsed_seconds / 3600 : 24;
  const spent = costUntil(dayCosts, untilHours);
  if (!dayCosts.has_actual && spent.plan <= 0) return null;
  // サーバー費は、Cloudflare だけの日 (2026-12-02〜) なら月額の日割りをその時刻までの割合で、
  // それより前の日は診断 1 件あたりの単価で見積もる。
  const server = serverCostFixedEstimate(
    which === "day" ? meta.day : meta.compare_day,
    untilHours / 24,
  );
  const result = economics(amounts, spent.cost, settings, server);
  return {
    totals: {
      diagnoses: amounts.diagnoses,
      net: amounts.net,
      fee: result.fee,
      server: result.server,
      ai: result.ai,
      cost: result.cost,
    },
    // この画面のサーバー費・AI費は、いつも概算 (サーバー費は月額の日割りか単価、AI費は単価)。「採算」の欄と同じく、
    // 推定の印は広告費の配信計画にだけ付け、概算であることは見出しの横に書く。
    estimates: { cost: spent.plan > 0, server: false, ai: false },
  };
}

const checks = {
  net: "課金率と診断1件あたりの売上を確認してください。",
  acquisition: "広告からの診断単価と、広告以外からの診断数を確認してください。",
  fee: "売上に対する決済手数料の割合を確認してください。",
  ai: "月の推移でAI費の内訳を確認してください。",
  server: "月の推移でサーバー費の実額を確認してください。",
  profit: "",
};

function amountText(value: number) {
  return value > 0 && value < 0.005 ? "¥0.01未満" : unitYen(value);
}

function gapText(value: number) {
  if (value === 0) return "±¥0.00";
  if (Math.abs(value) < 0.005) return "差は¥0.01未満";
  return (value > 0 ? "+" : "") + unitYen(value);
}

/** 日次・月次の冒頭。利益の月別目安と、内訳の3月末目標は別々に比較する。 */
export function ProfitOverview({
  values, estimates, volume, compare, milestone, partial, note, emptyText,
  accountWarning, onMetric, monthly = false, trendLinks, acquisitionDetail, monthDetail,
}: KgiCardProps & {
  monthly?: boolean;
  trendLinks?: ReactNode;
  acquisitionDetail?: string;
  monthDetail?: string;
  accountWarning?: string | null;
  onMetric?: (key: HeadlineKey) => void;
}) {
  const [profit, ...parts] = KGI_DEFINITIONS;
  const reference = milestone ?? { label: "3月末の目標", target: profit.target };
  const rows = parts.map((part) => ({
    ...part,
    gap: values ? (values[part.key] - part.target) * (part.better === "higher" ? 1 : -1) : 0,
  }));
  const first = rows.filter(row => row.gap <= -0.005).sort((a, b) => a.gap - b.gap)[0];
  const review = !values ? emptyText
    : monthly ? monthDetail
    : accountWarning ? accountWarning
    : estimates.cost ? "広告費に配信計画の金額が含まれます。採算で実際の広告費を確認してください。"
    : partial ? (compare ? "集計途中です。比較日の同じ時刻までの数字と比べてください。" : "集計途中です。比較日の利益はまだ表示できません。")
    : first ? `${first.label}が3月末の${first.better === "lower" ? "上限より" : "目標より"}${unitYen(-first.gap)}${first.better === "lower" ? "高く" : "低く"}なっています。${first.key === "acquisition" && acquisitionDetail ? acquisitionDetail : checks[first.key]}`
    : "内訳の各項目は、表示精度の範囲で3月末の目標を満たしています。";
  const metric = !partial && !accountWarning && !estimates.cost && first?.key === "net"
    ? "purchase_rate" : "diagnoses";
  return (
    <section aria-label="経営指標" className="tabular-nums">
      <div className="grid gap-7 lg:grid-cols-[2fr_3fr] lg:gap-12">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold">
            診断1件あたりの利益
            <InfoTip text={profit.hint} />
            <span className="text-xs font-normal text-[var(--nb-text-2)]">
              {partial && "集計途中 "}{values && (accountWarning ? "広告費要確認" : estimates.cost ? "推定" : !monthly || estimates.ai || estimates.server ? "概算" : "")}
            </span>
          </h2>
          <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <strong className="text-5xl font-semibold tracking-tight sm:text-6xl">
              {values ? unitYen(values.profit) : "—"}
            </strong>
            {values && <span className="text-sm text-[var(--nb-text-2)]">
              {reference.label}比 {gapText(values.profit - reference.target)}
            </span>}
          </div>
          {values && (
            <div className="mt-5">
              <div className="relative h-2 rounded-full bg-[var(--nb-surface-2)]">
                <div className="h-full rounded-full bg-[var(--nb-accent)]"
                  style={{ width: `${Math.max(0, Math.min(100, values.profit / profit.target * 100))}%` }} />
                {reference.target < profit.target && (
                  <span className="absolute -top-1 h-4 w-0.5 bg-[var(--nb-text)]"
                    style={{ left: `${reference.target / profit.target * 100}%` }} />
                )}
              </div>
              <div className="mt-2 flex justify-between text-xs text-[var(--nb-text-2)]">
                <span>{milestone && milestone.target !== profit.target && `${milestone.label} ${unitYen(milestone.target)}`}</span>
                <span>3月末の目標 {unitYen(profit.target)}</span>
              </div>
              {compare && (
                <p className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-sm">
                  <span>{compare.label}　{unitYen(compare.values.profit)}</span>
                  <span className="text-[var(--nb-text-2)]">比較日との差 {gapText(values.profit - compare.values.profit)}</span>
                </p>
              )}
            </div>
          )}
          {volume && (
            <div className="mt-5 flex flex-wrap items-baseline gap-x-3 border-t border-[var(--nb-border)] pt-4 text-sm">
              <span className="flex items-center gap-1">{monthly ? volume.label : "診断数"} <InfoTip text={volume.hint} /></span>
              <strong className="text-xl">{numberFormat.format(Math.round(volume.value))}件</strong>
              <span className="text-xs text-[var(--nb-text-2)]">3月の目標 {numberFormat.format(KGI_DAILY_DIAGNOSES_TARGET)}件/日</span>
              {volume.compare && <p className="mt-1 w-full text-xs text-[var(--nb-text-2)]">{volume.compare.label}　{numberFormat.format(volume.compare.value)}件</p>}
            </div>
          )}
          {monthly ? (
            <div className="mt-5 border-l-2 border-[var(--nb-accent)] bg-[var(--nb-surface-2)] px-4 py-3 text-sm leading-6">
              {review}
              {trendLinks}
            </div>
          ) : onMetric && (
            <div className="mt-5 border-l-2 border-[var(--nb-accent)] bg-[var(--nb-surface-2)] px-4 py-3 text-sm leading-6">
              <strong className="mr-4 block sm:inline">確認ポイント</strong>{review}
              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 font-semibold text-[var(--nb-accent)]">
                <a href="#day-economics" className="py-1 hover:underline">
                  {!values || estimates.cost || accountWarning ? "広告費を確認する" : first?.key === "acquisition" ? "広告費と利益の計算を見る" : "採算と広告費を見る"} ↓
                </a>
                <a href="#day-trend" className="py-1 hover:underline" onClick={() => onMetric(metric)}>
                  {metric === "purchase_rate" ? "課金率" : "診断数"}の推移を見る ↓
                </a>
              </div>
            </div>
          )}
        </div>
        {values && (
          <div>
            <h3 className="text-base font-bold">利益の内訳 <span className="text-xs font-normal text-[var(--nb-text-2)]">診断1件あたり</span></h3>
            <table className="mt-3 w-full text-right text-xs sm:text-sm">
              <thead className="text-[var(--nb-text-2)]">
                <tr>
                  <th className="py-2 text-left font-normal">項目</th>
                  <th className="font-normal">{monthly ? "月平均" : "金額"}</th>
                  {compare && <th className="font-normal">{compare.label}</th>}
                  <th className="font-normal">3月末目標</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(row => (
                  <tr key={row.key} className="border-t border-[var(--nb-border)]">
                    <th className="py-3 text-left font-medium">
                      <span className="flex items-center gap-1">{row.label}<InfoTip text={row.hint} /></span>
                    </th>
                    <td className="font-bold">
                      {amountText(values[row.key])}
                      {monthly && kgiEstimated(row.key, estimates) && (
                        <span className="ml-1 text-xs font-normal text-[var(--nb-text-2)]">{row.key === "acquisition" ? "推定" : "概算"}</span>
                      )}
                    </td>
                    {compare && <td className="text-[var(--nb-text-2)]">{amountText(compare.values[row.key])}</td>}
                    <td>{unitYen(row.target)}{row.better === "lower" && "以内"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <p className="mt-3 text-xs leading-5 text-[var(--nb-text-2)]">{note}</p>
    </section>
  );
}

/** 「1日の数字」の上に置く KGI。比べる日は、画面の既定の比較日 (同時刻)。 */
export function DayKgiCard({
  payload, onMetric, original = false,
}: {
  payload: NumbersPayload;
  onMetric: (key: HeadlineKey) => void;
  original?: boolean;
}) {
  if (!payload.costs || !payload.settings) return null;
  const now = dayTotals(payload, "day");
  const before = dayTotals(payload, "compare");
  const values = now ? kgiPerDiagnosis(now.totals) : null;
  const compareValues = before ? kgiPerDiagnosis(before.totals) : null;
  const { meta } = payload;
  const compareLabel = `${formatNumbersDay(meta.compare_day)}${meta.is_today ? "の同時刻" : ""}`;
  const { accounts_with_actual: actual, accounts_recent: recent } = payload.costs.day;
  const accountWarning = actual > 0 && actual < recent
    ? `広告費の実績は${actual}アカウント分です。直近7日間は${recent}アカウントに実績があります。入力漏れがないか確認してください。`
    : null;
  const counts = payload.day.until_cut;
  const adCount = counts.ad_diagnoses;
  const acquisitionDetail = now && adCount > 0 && adCount <= counts.diagnoses
    ? `広告経由は${numberFormat.format(adCount)}件（CPA ${unitYen(now.totals.cost / adCount)}）、広告以外は${numberFormat.format(counts.diagnoses - adCount)}件です。`
    : undefined;
  const View = original ? KgiCard : ProfitOverview;
  return (
    <View
      onMetric={onMetric}
      accountWarning={accountWarning}
      acquisitionDetail={acquisitionDetail}
      milestone={kgiProfitMilestone(meta.day)}
      partial={meta.is_today}
      volume={{
        label: "診断数（1日）",
        value: payload.day.until_cut.diagnoses,
        partial: meta.is_today,
        hint: "その日の診断数。目標は2027年3月に月150万人（31日で割った値）。今日は今の時刻までの数なので、目標と色では比べない。",
        compare: meta.compare_pending
          ? null
          : { label: compareLabel, value: payload.compare.until_cut.diagnoses },
      }}
      values={values}
      estimates={now?.estimates ?? { cost: false, server: false, ai: false }}
      compare={
        compareValues
          ? {
              label: before?.estimates.cost ? `${compareLabel}（広告費推定）` : compareLabel,
              values: compareValues,
            }
          : null
      }
      note={`サーバー費（Cloudflareの月額の日割りか、単価）とAI費（単価）は概算。実額は「月の推移」${meta.is_today ? "。今日は途中なので、目標との色分けはしません" : ""}`}
      emptyText={now ? "診断が0件のため、1件あたりの利益は計算できません。" : "この日の広告費がまだ入っていないので、利益と獲得コストが出せません。「採算」で入力状況を確認してください。"}
    />
  );
}
