import "server-only";

import { compat } from "./aisho-compat";
import { POLE_COPY } from "./bigdata-report-copy";
import stats from "./bigdata-report-stats.json";
import { DEMOGRAPHICS_AGES } from "./internal-numbers-demographics";
import {
  allThirtyTwoTypeIds, classifyThirtyTwoType, thirtyTwoImagePath, thirtyTwoEssence, type ThirtyTwoTypeId, thirtyTwoColor,
} from "./thirty-two-types";
import type { BigFiveDimension, FacetId } from "./types";

const facets = [
  "E_assertiveness", "E_warmth", "A_cooperation", "A_sympathy", "O_adventurousness",
  "O_imagination", "C_achievement", "C_orderliness", "N_volatility", "N_anxiety",
] as const satisfies readonly FacetId[];
const types = allThirtyTwoTypeIds();
type FacetScores = Record<FacetId, number>;
type Scores = Record<BigFiveDimension, number> & {
  facetScores?: Partial<FacetScores>;
  questionSet?: string;
};
type Demographics = { ageGroup?: string; gender?: string };
type FacetTables = Record<FacetId, Record<string, number[]>>;
type Cohort = { n: number; facetTables: FacetTables; typeShare: Partial<Record<ThirtyTwoTypeId, number>> };
const cohorts: Record<string, Cohort | undefined> = stats.cohorts;

function complete(scores?: Partial<FacetScores>): scores is FacetScores {
  return !!scores && facets.every((facet) => Number.isFinite(scores[facet]));
}

/** 表示する「上位◯%」の数字。10%未満は小数1けたまで出し、「◯人に1人」とずれないようにする。 */
function topPercent(share: number) {
  return share < 0.1 ? Math.max(0.1, Math.round(share * 1000) / 10) : Math.round(share * 100);
}

function topText(share: number) {
  return share < 0.001 ? "上位0.1%以内" : `上位${topPercent(share)}%`;
}

/** 「上位◯%」と並べる「◯人に1人」。表示した%から計算して、2つの数字が食い違わないようにする。 */
function topOneIn(share: number) {
  return share <= 0.25 ? `${Math.round(100 / topPercent(share)).toLocaleString("ja-JP")}人に1人` : null;
}

function oneIn(share: number, limit = 0.25) {
  return share > 0 && share <= limit ? `${Math.round(1 / share).toLocaleString("ja-JP")}人に1人` : null;
}

function percent(share: number) {
  return `約${(share * 100).toFixed(1)}%`;
}

function facetMetrics(scores: FacetScores, tables: FacetTables) {
  return facets.map((facet) => {
    const bins = Object.entries(tables[facet]).map(([value, [above, equal]]) => ({
      value: Number(value), above, equal,
    })).sort((a, b) => a.value - b.value);
    const score = scores[facet];
    const nearest = bins.reduce((best, bin) =>
      Math.abs(bin.value - score) < Math.abs(best.value - score) ? bin : best);
    const highTop = nearest.above + nearest.equal / 2;
    const side = highTop <= 0.5 ? "high" as const : "low" as const;
    // 補数を取った際の浮動小数点誤差で、同率順位や表示の丸めが変わるのを防ぐ。
    const share = Number(Math.min(highTop, 1 - highTop).toFixed(12));
    const [high, low] = POLE_COPY[facet];
    const pole = side === "high" ? high : low;
    return {
      facet, side, ...pole, share, top: topText(share), oneIn: topOneIn(share),
      leftLabel: side === "high" ? low.label : high.label,
      rightLabel: pole.label,
      position: 1 - highTop,
      histogram: (side === "high" ? bins : bins.reverse()).map(({ value, equal }) => ({
        share: equal, isYou: value === nearest.value,
        inTop: side === "high" ? value >= nearest.value : value <= nearest.value,
      })),
    };
  });
}

type FacetMetric = ReturnType<typeof facetMetrics>[number];
type Individuality = { n: number; table: Record<string, number[]> };

/**
 * 個性派度: 10項目それぞれで平均（真ん中の人）からどれだけ離れているか（0〜1）の平均。
 * 全体の分布と比べ、上半分なら「個性がはっきりした人」、下半分なら「バランスのとれた人」として、
 * どちらも良さとして上位◯%を出す。
 */
function individualityResult(metrics: FacetMetric[], data: Individuality | undefined) {
  if (!data) return null;
  const score = metrics.reduce((total, m) => total + Math.abs(2 * m.position - 1), 0) / metrics.length;
  const bins = Object.entries(data.table).map(([value, [above, equal]]) => ({ value: Number(value), above, equal }));
  const nearest = bins.reduce((best, bin) => Math.abs(bin.value - score) < Math.abs(best.value - score) ? bin : best);
  const uniqueTop = nearest.above + nearest.equal / 2;
  const unique = uniqueTop <= 0.5;
  const share = Number((unique ? uniqueTop : 1 - uniqueTop).toFixed(12));
  return {
    unique, share,
    label: unique ? "個性がはっきりした人" : "バランスのとれた人",
    top: share <= 0.25 ? topText(share) : null,
    body: unique
      ? "いくつもの項目で、はっきりとした持ち味があるタイプです。会った人の印象に残りやすいのも、そのためです。"
      : "どの項目もかたよりが少なく、場面に合わせていろいろな顔を見せられるタイプです。誰とでも自然に合わせられる、懐の深い人です。",
  };
}

type TypeShares = Record<ThirtyTwoTypeId, number>;

function typeRarity(type: ThirtyTwoTypeId, shares: TypeShares) {
  const share = shares[type];
  const chart = types.map((id) => ({
    type: id, name: thirtyTwoEssence(id), share: shares[id], isYou: id === type,
  })).sort((a, b) => b.share - a.share);
  const rareRank = chart.filter((row) => row.share < share).length + 1;
  const commonRank = chart.filter((row) => row.share > share).length + 1;
  return {
    chart, share, percent: percent(share), oneIn: oneIn(share),
    rank: rareRank <= 16
      ? `32タイプの中で${rareRank === 1 ? "いちばん" : `${rareRank}番目に`}めずらしいタイプ`
      : `32タイプの中で${commonRank === 1 ? "いちばん" : `${commonRank}番目に`}多い、仲間が見つかりやすいタイプ`,
  };
}

function cohortResult(scores: FacetScores, type: ThirtyTwoTypeId, { ageGroup, gender }: Demographics) {
  const age = DEMOGRAPHICS_AGES.find(({ key }) => key && key === ageGroup);
  if (!age) return null;
  const specific = gender === "female" || gender === "male" ? cohorts[`${age.key}|${gender}`] : undefined;
  const cohort = specific ?? cohorts[`${age.key}|all`];
  if (!cohort) return null;
  const group = specific ? (gender === "female" ? "女性" : "男性") : "人";
  const share = cohort.typeShare[type];
  return {
    title: `${age.label}の${group}の中で`,
    nLabel: `約${(Math.floor(cohort.n / 100) * 100).toLocaleString("ja-JP")}人`,
    strengths: facetMetrics(scores, cohort.facetTables).sort((a, b) => a.share - b.share)
      .slice(0, 2).map(({ facet, label, top }) => ({ facet, label, top })),
    typeShare: share === undefined ? null : { percent: percent(share), oneIn: oneIn(share) },
  };
}

// 「あなたと相性の一番良い人は何人？」(2026-12-10 本人の案)。
// 相性診断の点がいちばん高い 1 タイプを「このキャラ」として出し、その人数を数える
// (32 タイプとも同点なしで 1 つに決まる。S の相手がいない 8 タイプは A ランクの相手になる)。
// S・A をまとめて数えていた頃は 8%〜85% で、半分以上が「好相性」になるタイプが 10 あった。
// 人数は表示している母数 (populationLabel) から出し、文の「116万人」と食い違わないようにする。
const POPULATION = Number.parseInt(stats.populationLabel, 10) * 10_000;

// 本人のキャラと相手のキャラが並んだ絵 (public/result-upgrade/best-match/<本人のタイプ>.webp)。
// 絵があるタイプだけここに足す。無いタイプは相手のキャラの絵を出す。
// どのタイプがどの絵のファイルを使うか。お互いが一番同士の 4 組は 1 枚を共用する (全 28 枚)。
const BEST_MATCH_PAIR_FILES: Record<ThirtyTwoTypeId, ThirtyTwoTypeId> = {
  "sparkle-dolphin__N": "sparkle-dolphin__N",
  "sparkle-dolphin__R": "sparkle-dolphin__R",
  "ambition-lion__N": "ambition-lion__N",
  "ambition-lion__R": "ambition-lion__R",
  "quiet-owl__N": "quiet-owl__N",
  "quiet-owl__R": "sparkle-dolphin__R",
  "seeker-wolf__N": "seeker-wolf__N",
  "seeker-wolf__R": "seeker-wolf__R",
  "idea-monkey__N": "idea-monkey__N",
  "idea-monkey__R": "idea-monkey__R",
  "whim-fox__N": "whim-fox__N",
  "whim-fox__R": "whim-fox__R",
  "dreamer-rabbit__N": "dreamer-rabbit__N",
  "dreamer-rabbit__R": "idea-monkey__R",
  "fantasy-cat__N": "fantasy-cat__N",
  "fantasy-cat__R": "fantasy-cat__R",
  "caretaker-dog__N": "caretaker-dog__N",
  "caretaker-dog__R": "caretaker-dog__R",
  "brisk-tiger__N": "brisk-tiger__N",
  "brisk-tiger__R": "brisk-tiger__R",
  "earnest-elephant__N": "earnest-elephant__N",
  "earnest-elephant__R": "caretaker-dog__R",
  "steady-turtle__N": "steady-turtle__N",
  "steady-turtle__R": "steady-turtle__R",
  "smiley-panda__N": "smiley-panda__N",
  "smiley-panda__R": "smiley-panda__R",
  "playful-raccoon__N": "playful-raccoon__N",
  "playful-raccoon__R": "playful-raccoon__R",
  "gentle-koala__N": "gentle-koala__N",
  "gentle-koala__R": "smiley-panda__R",
  "solo-hedgehog__N": "solo-hedgehog__N",
  "solo-hedgehog__R": "solo-hedgehog__R",
};

function loveResult(type: ThirtyTwoTypeId, shares: TypeShares) {
  const [best] = types
    .map((id) => ({ type: id, ...compat(type, id) }))
    .sort((a, b) => b.percent - a.percent || b.raw - a.raw);
  if (!best) return null;
  const share = shares[best.type];
  const people = share * POPULATION;
  return {
    goodShare: share, oneIn: oneIn(share, 1),
    ratio: `${stats.populationLabel}の${percent(share)}`,
    // 人数は100人単位まで出す (2026-12-10 本人「もう少し詳しく載せよう」)。
    // 割合は約5万人の回答から出した目安なので、1人単位までは出さない。
    // カードの大きい数字には「約」を付けない (2026-12-10 本人「主張が強い」)。100人単位に丸めた目安で、
    // 目安であることは章の最後の注記 (sampleNote) と「ここまでのポイント」の文で伝える。
    people: `${(Math.round(people / 100) * 100).toLocaleString("ja-JP")}人`,
    partner: {
      type: best.type, name: thirtyTwoEssence(best.type), rank: best.rank,
      percent: best.percent, stars: best.stars,
      image: thirtyTwoImagePath(best.type), pairImage: `/result-upgrade/best-match/${BEST_MATCH_PAIR_FILES[type]}.webp`,
    },
  };
}

// 友達からいちばん多く見られるタイプのキャラを、背景を透明にした絵 (public/result-upgrade/friend-view/)。
// 1 位に出てくるのは 9 タイプだけ。データを入れ替えて別のタイプが 1 位になったら、ここに絵を足す。
const FRIEND_VIEW_CUTOUTS = new Set<ThirtyTwoTypeId>([
  "sparkle-dolphin__N", "caretaker-dog__N", "idea-monkey__N", "sparkle-dolphin__R", "idea-monkey__R",
  "caretaker-dog__R", "brisk-tiger__N", "ambition-lion__R", "whim-fox__R",
]);

function friendResult(type: ThirtyTwoTypeId, metrics: FacetMetric[]) {
  const views: Partial<Record<ThirtyTwoTypeId, (typeof stats.friendView)[keyof typeof stats.friendView]>> = stats.friendView;
  const view = views[type];
  if (!view || view.n < 100) return null;
  const name = thirtyTwoEssence(type);
  const matchPercent = Math.max(1, Math.round(view.match * 100));
  // タイプ全体の傾向なので、本人がはっきり反対側にいる項目は出さない（本人の結果と食い違って見えるため）。
  const contradicts = (facet: FacetId) => {
    const own = metrics.find((m) => m.facet === facet);
    const gapSide = view.absGaps[facet] > 0 ? "high" : "low";
    return !!own && own.side !== gapSide && own.share <= 0.35;
  };
  const gaps = facets.filter((f) => Math.sign(view.gaps[f]) === Math.sign(view.absGaps[f])
    && Math.abs(view.absGaps[f]) >= 0.3 && !contradicts(f))
    .sort((a, b) => Math.abs(view.gaps[b]) - Math.abs(view.gaps[a])).slice(0, 2);
  return {
    nLabel: `約${(Math.round(view.n / 10) * 10).toLocaleString("ja-JP")}件`,
    matchPercent,
    // 一致率が低くても「欠点」にしない。低い・中くらい・高いの3つとも、良さとして言い切る見出しにする。
    headline: view.match < 0.10 ? "まだ見せていない一面を持つタイプ"
      : view.match >= 0.20 ? "中身がまっすぐ伝わるタイプ" : "知るほど味が出るタイプ",
    // 「友達からも『◯◯』に見えた人は ◯%」の下に添える一文 (2026-12-10 書き直し案)。
    tail: view.match < 0.10 ? "友達がまだ知らない一面が、たくさんありそうです。"
      : view.match >= 0.20 ? "あなたの中身が、そのまま伝わりやすいタイプです。"
      : "付き合うほど、本当のあなたが伝わっていきます。",
    note: view.match < 0.10
      ? `友達の回答で「${name}」だったのは${matchPercent}%。友達もまだ知らない一面が、たくさんありそうです。`
      : view.match >= 0.20
        ? `友達の回答の${matchPercent}%が「${name}」でした。あなたの中身が、そのまま伝わりやすいタイプです。`
        : `友達の回答で「${name}」だったのは${matchPercent}%。付き合うほど、本当のあなたが伝わっていきます。`,
    perceived: view.topPerceived.flatMap(([id, share]) => {
      const perceived = types.find((candidate) => candidate === id);
      if (!perceived || typeof share !== "number") return [];
      return [{
        type: perceived, name: thirtyTwoEssence(perceived), percent: `${Math.round(share * 100)}%`,
        image: thirtyTwoImagePath(perceived), cutout: FRIEND_VIEW_CUTOUTS.has(perceived) ? `/result-upgrade/friend-view/${perceived}.webp` : null,
        color: thirtyTwoColor(perceived), isSame: perceived === type,
      }];
    }),
    gaps: gaps.map((facet) => {
      const label = POLE_COPY[facet][view.absGaps[facet] > 0 ? 0 : 1].label;
      return { facet, label, line: `友達には『${label}』と映りやすい` };
    }),
  };
}

export function buildBigDataReport(scores: Scores, demographics: Demographics = {}) {
  if (!complete(scores.facetScores)) return null;
  const type = classifyThirtyTwoType(scores);
  const isLegacy = scores.questionSet !== "v2";
  const table = isLegacy ? stats.legacy : stats;
  const metrics = facetMetrics(scores.facetScores, table.facetTables);
  const map = metrics.map(({ facet, position, share, label, top }) => ({
    highLabel: POLE_COPY[facet][0].label, lowLabel: POLE_COPY[facet][1].label, position,
    text: share >= 0.40 ? "どちらの良さも持つバランス型"
      : share <= 0.10 ? `「${label}」寄り・${top}` : `どちらかといえば「${label}」寄り`,
  }));
  const strengths = [...metrics].sort((a, b) => a.share - b.share).slice(0, 3);
  const individuality = individualityResult(metrics, (table as { individuality?: Individuality }).individuality);
  // 冒頭の見出し: いちばんめずらしい強みを、1,000人の点で見せる（点の数は表示した%に合わせる）。
  const best = strengths[0];
  const count = Math.max(1, Math.round(topPercent(best.share) * 10));
  const hero = {
    seed: `${type}:${best.facet}`, label: best.label, top: best.top, count,
    caption: `1,000人のうち、あなたほど『${best.label}』に寄っている人は約${count}人。ピンクの点がその人たちです。`,
  };
  // 相性の一番良い人の人数は、相手側の分布なので、本人の質問の時期に関係なく今のタイプの割合で数える。
  const love = loveResult(type, stats.typeShare);
  const friendView = friendResult(type, metrics);
  const rarity = typeRarity(type, table.typeShare);
  return {
    type, typeName: thirtyTwoEssence(type), typeImage: thirtyTwoImagePath(type), isLegacy,
    populationLabel: stats.populationLabel, sampleNote: isLegacy ? stats.legacySampleNote : stats.sampleNote,
    basisNote: isLegacy ? "※割合は、あなたと同じ時期の質問で診断した約98万人の回答から出した目安です。" : "※割合は、最近診断した約5万人の回答をもとに出した目安です。", friendN: stats.friendN,
    hero, individuality, rarity, strengths, map, love,
    cohort: isLegacy ? null : cohortResult(scores.facetScores, type, demographics),
    friendView,
    summary: [
      `いちばんの強みは『${best.label}』（${best.top}）`,
      // 「個性の強さ」のかたまりを出していない間は、まとめにも出さない (2026-12-10)。
      // まとめは今出しているカードの中身とそろえる (2026-12-10: 「約」を外す、友達は1位のタイプ、めずらしさを足す)。
      ...(love ? [`相性の一番良い人は${love.people}`] : []),
      ...(friendView?.perceived[0] ? [`友達からいちばん多く見られるのは『${friendView.perceived[0].name}』`] : []),
      ...(rarity.oneIn ? [`あなたのタイプは${rarity.oneIn}`] : []),
    ],
  };
}

export type BigDataReportData = NonNullable<ReturnType<typeof buildBigDataReport>>;
