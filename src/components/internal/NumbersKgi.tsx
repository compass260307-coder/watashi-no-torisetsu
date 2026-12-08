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

export function KgiCard({
  values,
  estimates,
  compare = null,
  volume = null,
  milestone = null,
  partial = false,
  note,
  emptyText,
}: {
  values: KgiValues | null;
  estimates: KgiEstimates;
  compare?: KgiCompare | null;
  volume?: KgiVolume | null;
  milestone?: { label: string; target: number } | null;
  partial?: boolean;
  note?: ReactNode;
  emptyText: string;
}) {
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

/** 「1日の数字」の上に置く KGI。比べる日は、画面の既定の比較日 (同時刻)。 */
export function DayKgiCard({ payload }: { payload: NumbersPayload }) {
  if (!payload.costs || !payload.settings) return null;
  const now = dayTotals(payload, "day");
  const before = dayTotals(payload, "compare");
  const values = now ? kgiPerDiagnosis(now.totals) : null;
  const compareValues = before ? kgiPerDiagnosis(before.totals) : null;
  const { meta } = payload;
  const compareLabel = `${formatNumbersDay(meta.compare_day)}${meta.is_today ? "の同時刻" : ""}`;
  return (
    <KgiCard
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
              label: compareLabel,
              values: compareValues,
            }
          : null
      }
      note={`サーバー費（Cloudflareの月額の日割りか、単価）とAI費（単価）は概算。実額は「月の推移」${meta.is_today ? "。今日は途中なので、目標との色分けはしません" : ""}`}
      emptyText="この日の広告費がまだ入っていないので、利益と獲得コストが出せません。下の「採算」から広告費を入れてください。"
    />
  );
}
