"use client";

// KGI (診断 1 件あたりの利益と、その内訳) を目標と並べて出す。目標は
// src/lib/internal-numbers-kgi.ts。届いている数字は緑、届いていない数字は赤。
// 推定 (配信計画・概算の単価) を含む数字は色を付けない (推定を確かな結果に見せない)。
import type { ReactNode } from "react";

import {
  costUntil,
  economics,
  formatNumbersDay,
  type NumbersCosts,
  type NumbersPayload,
} from "@/lib/internal-numbers";
import {
  KGI_DEFINITIONS,
  kgiEstimated,
  kgiMet,
  kgiPerDiagnosis,
  type KgiDefinition,
  type KgiEstimates,
  type KgiTotals,
  type KgiValues,
} from "@/lib/internal-numbers-kgi";

import { InfoTip, Section } from "./numbers-ui";

const unitYen = (value: number) =>
  `${value < 0 ? "−" : ""}¥${Math.abs(value).toFixed(2)}`;

export interface KgiCompare {
  label: string;
  values: KgiValues;
}

export function KgiCard({
  values,
  estimates,
  compare = null,
  note,
  emptyText,
}: {
  values: KgiValues | null;
  estimates: KgiEstimates;
  compare?: KgiCompare | null;
  note?: ReactNode;
  emptyText: string;
}) {
  const [main, ...parts] = KGI_DEFINITIONS;
  return (
    <Section
      title="KGI（診断1件あたり）"
      hint="目標は2027年2月末の値。費用は「以内」が目標。"
      note={note}
    >
      {values ? (
        <div className="grid gap-x-10 gap-y-7 pt-5 xl:grid-cols-[auto_1fr] xl:items-start">
          <KgiTile
            definition={main}
            value={values[main.key]}
            estimated={kgiEstimated(main.key, estimates)}
            compare={compare ? { label: compare.label, value: compare.values[main.key] } : null}
            large
          />
          <dl className="grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3 xl:grid-cols-5">
            {parts.map((definition) => (
              <KgiTile
                key={definition.key}
                definition={definition}
                value={values[definition.key]}
                estimated={kgiEstimated(definition.key, estimates)}
                compare={
                  compare
                    ? { label: compare.label, value: compare.values[definition.key] }
                    : null
                }
              />
            ))}
          </dl>
        </div>
      ) : (
        <p className="pt-5 text-base leading-relaxed text-[var(--nb-text-2)]">
          {emptyText}
        </p>
      )}
    </Section>
  );
}

function KgiTile({
  definition,
  value,
  estimated,
  compare,
  large = false,
}: {
  definition: KgiDefinition;
  value: number;
  estimated: boolean;
  compare: { label: string; value: number } | null;
  large?: boolean;
}) {
  const met = kgiMet(definition, value);
  const tone = estimated ? "var(--nb-text)" : met ? "var(--nb-up)" : "var(--nb-down)";
  const gap = Math.abs(definition.target - value);
  const targetText = `目標 ${unitYen(definition.target)}${definition.better === "lower" ? " 以内" : ""}`;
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
              large ? "text-[2.25rem] xl:text-[2.75rem]" : "text-[1.5rem] xl:text-[1.625rem]"
            }`}
            style={{ color: tone }}
          >
            {unitYen(value)}
          </span>
          {estimated && (
            <span className="rounded-[5px] bg-[var(--nb-surface-2)] px-1.5 py-0.5 text-[13px] leading-none text-[var(--nb-text-2)]">
              推定
            </span>
          )}
        </span>
        <span className="mt-0.5 block text-[13px] tabular-nums text-[var(--nb-text-3)]">
          {targetText}
          {" ・ "}
          <span className="whitespace-nowrap">
            {met ? "達成" : `あと ${unitYen(gap)}`}
          </span>
        </span>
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
  const result = economics(amounts, spent.cost, settings);
  return {
    totals: {
      diagnoses: amounts.diagnoses,
      net: amounts.net,
      fee: result.fee,
      server: result.server,
      ai: result.ai,
      cost: result.cost,
    },
    // この画面のサーバー費・AI費は、いつも単価からの概算。「採算」の欄と同じく、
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
  return (
    <KgiCard
      values={values}
      estimates={now?.estimates ?? { cost: false, server: false, ai: false }}
      compare={
        compareValues
          ? {
              label: `${formatNumbersDay(meta.compare_day)}${meta.is_today ? "の同時刻" : ""}`,
              values: compareValues,
            }
          : null
      }
      note="サーバー費・AI費は単価からの概算。実額は「月の推移」"
      emptyText="この日の広告費がまだ入っていないので、利益と獲得コストが出せません。下の「採算」から広告費を入れてください。"
    />
  );
}
