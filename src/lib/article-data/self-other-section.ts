import type { ArticleSection } from "../articles";
import { SELF_OTHER_STATS } from "./self-other-stats";

const TRAITS = [
  ["E", "外向性"],
  ["A", "協調性"],
  ["O", "開放性"],
  ["C", "誠実性"],
  ["N", "神経症傾向"],
] as const;

type Trait = (typeof TRAITS)[number][0];
type Scores = { r: number; gap: number };
type SelfOtherStats = {
  asOf: string;
  periodStart: string;
  revisionDate: string;
  pairs: number;
  traits: Record<Trait, Scores>;
  facets: Record<keyof typeof SELF_OTHER_STATS.facets, Scores>;
  byVersion: Record<"current" | "previous", Record<Trait, number>>;
};

function fmtR(value: number): string {
  const sign = value < 0 ? "−" : "";
  return `${sign}${Math.abs(value).toFixed(2).replace(/^0\./, ".")}`;
}

function fmtGap(value: number): string {
  const sign = value === 0 ? "" : value > 0 ? "+" : "−";
  return `${sign}${Math.abs(value).toFixed(2)}`;
}

function fmtDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return `${year}年${month}月${day}日`;
}

function fmtPairs(pairs: number): string {
  return pairs >= 10000
    ? `約${Math.round(pairs / 10000)}万件`
    : `約${Math.round(pairs / 1000).toLocaleString("ja-JP")}千件`;
}

export function selfOtherDataSections(
  stats: SelfOtherStats = SELF_OTHER_STATS,
): ArticleSection[] {
  const { asOf, periodStart, revisionDate, pairs, facets, byVersion } = stats;
  const traits = TRAITS.map(([key, name]) => ({ key, name, ...stats.traits[key] }));
  const highest = traits.reduce((best, trait) => trait.r > best.r ? trait : best);
  const lowest = traits.reduce((best, trait) => trait.r < best.r ? trait : best);
  const largestGap = traits.reduce((best, trait) =>
    Math.abs(trait.gap) > Math.abs(best.gap) ? trait : best,
  );
  const below = traits.filter(({ r }) => r < 0.40).length;
  const comparison = below === traits.length
    ? "いずれの特性もこの水準を下回る。"
    : below === 0
      ? "いずれの特性もこの水準に達している。"
      : "一部の特性でこの水準に達し、他の特性ではこれを下回る。";

  const discussion = [
    `小項目で見ると、一致の高低は第3節で述べた観察しやすさの知見とおおむね対応する。相関が最も高かったのは外向性の「主張力」（${fmtR(facets.E_assertiveness.r)}）であり、開放性の「想像力」（${fmtR(facets.O_imagination.r)}）は低かった。主張力は、発言の多さや会話の始め方として外に現れる。想像力は本人の頭の中で起きることであり、外からは見えにくい。`,
    `例外は外向性の「温かさ」である。温かさは平均の差が最も大きく（${fmtGap(facets.E_warmth.gap)}）、相関は最も低かった（${fmtR(facets.E_warmth.r)}）。友達診断の温かさの3問は、「一緒にいると場が和む」のように、回答者自身がその人といるときにどう感じるかを尋ねている。これに対し、自己診断の温かさは、初対面の相手を含む人との関わり方全般を尋ねている。2つは、同じ名前の小項目でありながら、異なる場面を対象にしている。加えて、友達診断の回答者は本人が選んだ相手であり、本人と過ごすことを好む人が多いと考えられる。友達の評定が全体に高く、自己評価との対応が弱いのは、このためである可能性がある。友達の前での本人は、本人が考える以上に周りを和ませているのかもしれない。`,
    `日本語版の自己診断の質問は、${fmtDate(revisionDate)}に改訂された。改訂の前と後に分けて集計すると、外向性の平均の差は改訂後が${fmtGap(byVersion.current.E)}、改訂前が${fmtGap(byVersion.previous.E)}であった。一方、協調性と開放性では、差の向きが改訂の前後で逆になった。神経症傾向では、差の大きさが改訂の前後で大きく異なった（改訂後${fmtGap(byVersion.current.N)}、改訂前${fmtGap(byVersion.previous.N)}）。外向性で友達が本人より高く評定する傾向は、質問の書き方によらず安定している。協調性・開放性・神経症傾向の差は、質問の書き方に左右される程度の大きさであり、方向を解釈するには足りない。`,
  ];
  if (below > 0) {
    discussion.push(
      below === traits.length
        ? "相関が第2節のメタ分析の水準を下回った理由としては、友達診断の項目数が小項目あたり3問と少なく、測定の誤差が大きいことが考えられる。誤差の大きい得点どうしの相関は、実際の対応よりも低く出る。"
        : "相関がメタ分析の水準を下回る特性があった理由としては、友達診断の項目数が小項目あたり3問と少なく、測定の誤差が大きいことが考えられる。誤差の大きい得点どうしの相関は、実際の対応よりも低く出る。",
    );
  }

  return [
    {
      heading: "11.1 本診断のデータ",
      paragraphs: [
        `本診断に蓄積されたデータから、日本語版の自己診断と友達診断の対応を集計した。対象は、${fmtDate(periodStart)}から${fmtDate(asOf)}までに行われた友達診断${fmtPairs(pairs)}である。各件について、友達による評定と、評定された本人の自己診断とを特性ごとに比較した。数値は毎週更新している。`,
        "特性ごとの相関と、平均の差（友達による評定から自己評価を引いた値。0から10の尺度）は次のとおりである。",
      ],
      list: traits.map(({ key, name, r, gap }) => ({
        term: `${name}（${key}）`,
        body: `相関 ${fmtR(r)}、平均の差 ${fmtGap(gap)}`,
      })),
    },
    {
      heading: "11.2 データに見られる傾向",
      paragraphs: [
        `相関は ${fmtR(lowest.r)} から ${fmtR(highest.r)} の範囲にあった。第2節で述べたメタ分析の水準（およそ .40 から .50）と比べると、${comparison}相関が最も高かったのは${highest.name}、最も低かったのは${lowest.name}である。`,
        `平均の差は${largestGap.name}で最も大きく、友達は本人よりも${largestGap.gap > 0 ? "高く" : "低く"}評定していた。第6節で述べたKimら（2019）のメタ分析では、自己評価と他者評価の平均の差は全体として極めて小さかった。本診断で差が見られる理由としては、第12節で述べる評定者の選ばれ方と項目の違いが考えられる。ただし、本集計からはそのいずれであるかを判定できない。`,
        "この集計は、友達診断を依頼した利用者とその友達に限られる。また、数値は集団の平均であり、個人のギャップの読み方を変えるものではない。",
      ],
    },
    {
      heading: "11.3 考察",
      paragraphs: discussion,
    },
  ];
}
