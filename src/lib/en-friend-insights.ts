import { friendComparisons, friendSummary } from "@/i18n/en/friend-comparisons";
import { EN_RESULT_AXES } from "@/i18n/en/result";
import { buildDimensionGaps, type BigFiveScores, type DimensionGap } from "./perception-analysis";
import { gapDir3 } from "./perception-gap-detail";

export function enComparison(gap: DimensionGap) {
  const { key, selfPercent, otherPercent } = gap;
  const direction = gapDir3(selfPercent, otherPercent);
  // Only describe a shared preference when both ratings are clear of the midpoint.
  const perspective =
    direction === "self_lower" ? "friendHigher" :
    direction === "self_higher" ? "friendLower" :
    Math.min(selfPercent, otherPercent) >= 60 ? "bothHigh" :
    Math.max(selfPercent, otherPercent) <= 40 ? "bothLow" : "middle";
  const title = EN_RESULT_AXES.find((axis) => axis.dim === key)!.title;
  return { ...gap, title, direction, ...friendComparisons[key][perspective] };
}

export function enFriendInsights(self: BigFiveScores, other: BigFiveScores) {
  const comparisons = buildDimensionGaps(self, other)
    .sort((a, b) => b.diffPoints - a.diffPoints)
    .map(enComparison);
  const focus = comparisons[0];
  const close = comparisons.filter((item) => item.direction === "match");
  const allClose = close.length === comparisons.length;
  const tied = focus.diffPoints === comparisons[1].diffPoints;
  const headline = focus.diffPoints === 0
    ? friendSummary.same
    : allClose
      ? friendSummary.close
      : tied
        ? friendSummary.tie
        : friendSummary.difference;
  const compatibility = allClose
    ? friendSummary.overlap
    : close.length
      ? friendSummary.partial
      : friendSummary.different;
  const love = (other.A ?? 5) >= 5
    ? friendSummary.cooperative
    : friendSummary.independent;
  const care = (other.N ?? 5) >= 5
    ? friendSummary.sensitive
    : friendSummary.steady;
  return {
    comparisons, focus, headline, compatibility, love, care,
    nurture: comparisons.map((item) => ({
      title: item.title,
      body: item === focus ? item.tip : `${item.story} ${item.tip}`,
    })),
    traps: comparisons.map(({ title, caution }) => ({ title, body: caution })),
  };
}
