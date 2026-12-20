import type { EnArticleSection } from "../articles-en";
import { SELF_OTHER_STATS } from "./self-other-stats";

const traits = {
  E: "Extraversion",
  A: "Agreeableness",
  O: "Openness",
  C: "Conscientiousness",
  N: "Neuroticism",
} as const;
const date = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });
const signed = (n: number) => (n > 0 ? "+" : "") + n.toFixed(2);

export function englishSelfOtherSections(): EnArticleSection[] {
  const stats = SELF_OTHER_STATS;
  const rows = (Object.keys(traits) as (keyof typeof traits)[]).map(key => ({
    term: traits[key], ...stats.traits[key],
  }));
  const warmth = stats.facets.E_warmth;
  return [
    {
      heading: "What the Japanese edition recorded",
      paragraphs: [
        `From ${date.format(new Date(stats.periodStart))} through ${date.format(new Date(stats.asOf))}, the Japanese edition of Alice Personalities recorded approximately ${stats.pairs.toLocaleString("en-US")} friend assessments paired with self-assessments. The count is rounded to the nearest thousand and refers to pairs of ratings, not unique users.`,
        "For each trait, the correlation (r) describes how closely the two sets of scores vary together. The mean gap is the friend rating minus the self-rating on a scale from 0 to 10. A positive gap means friends gave a higher rating on average.",
      ],
      list: rows.map(({ term, r, gap }) => ({
        term, body: `Correlation (r) = ${r.toFixed(2)}. Mean gap = ${signed(gap)} points.`,
      })),
    },
    {
      heading: "How to interpret the figures",
      paragraphs: [
        `For extraversion, the correlation was ${stats.traits.E.r.toFixed(2)} and the mean gap was ${signed(stats.traits.E.gap)} points. These quantities answer different questions. A correlation of ${stats.traits.E.r.toFixed(2)} cannot be read as the proportion of friends who agreed with the self-rating.`,
        `The Japanese self-assessment changed on ${date.format(new Date(stats.revisionDate))}. The mean gap for agreeableness was ${signed(stats.byVersion.previous.A)} before the revision and ${signed(stats.byVersion.current.A)} afterward. A comparison across versions cannot isolate changes in wording from differences in who participated.`,
      ],
    },
    {
      heading: "A closer look at warmth",
      paragraphs: [
        `Within extraversion, the correlation for assertiveness was ${stats.facets.E_assertiveness.r.toFixed(2)}. For warmth it was ${warmth.r.toFixed(2)}, with a mean gap of ${signed(warmth.gap)} points. Questions about initiating a conversation give both people a fairly visible event to consider.`,
        "Some friend questions about warmth concern how comfortable the observer feels around the person. Self-assessment questions also cover encounters with unfamiliar people. The choice of friends and the difference in wording could both contribute to the gap. These data cannot tell us how much each contributes.",
      ],
    },
  ];
}
