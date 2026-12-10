import type { FacetId, Question } from "./types";
import { FACET_TO_DIMENSION } from "./types";

// 自己診断 50 問の新セット (v2)。現行 (src/lib/questions.ts) と並存させ、比較検証に使う。
//
// 方針:
//   - 10 ファセット × 5 問 = 50 問は現行と同じ。採点 (src/lib/diagnosis.ts) はファセット単位なので流用できる。
//   - 「〜なタイプだ」という抽象的な自己評価をやめ、具体的な場面の本音を聞く。
//   - 出題順はファセットを混ぜる (1 ページ 10 問に 10 ファセットから 1 問ずつ)。
//   - id は表示順の通し番号 (1〜50)。途中再開のページ計算と設問到達の計測が
//     「id = 表示順」を前提にしているため、定義順ではなく表示順で採番する。
//
// 編集しやすさのため、定義はファセットごとにまとめ、表示順は DISPLAY_ORDER で別に持つ。

type Item = readonly [text: string, reversed: boolean];

const ITEMS_BY_FACET: ReadonlyArray<readonly [FacetId, readonly Item[]]> = [
  // 定義番号 1-5
  ["E_assertiveness", [
    ["話し合いで誰も発言しないとき、最初に口を開くのは自分であることが多い。", false],
    ["食事の行き先を決めるとき、「どこでもいい」と言わず自分から候補を出す。", false],
    ["まとめ役より、誰かについていく方が気が楽だ。", true],
    ["相手が年上や立場が上の人でも、違うと思ったことはその場で伝える。", false],
    ["自己紹介の順番が回ってくるのは、できれば最後のほうがいい。", true],
  ]],
  // 定義番号 6-10 (定義番号 9 は 2026-11-25 に順方向 → 逆転、定義番号 10 は 2026-12-08 に逆転 → 順方向に変えた。順 3 / 逆転 2)
  ["E_warmth", [
    ["人が多い場所にいると、なんだか元気が出る。", false],
    ["誘われるのを待つより、自分から誘うことのほうが多い。", false],
    ["道で知り合いを見かけても、気づかれなければそのまま通り過ぎる。", true],
    ["休みの日は、誰にも会わずに過ごしたい。", true],
    ["用がなくても、友達によく連絡するほうだ。", false],
  ]],
  // 定義番号 11-15 (定義番号 13 は 2026-12-05 に「相手が誰でも」を外す文だけの書き換え。向きは同じ)
  ["A_cooperation", [
    ["意見が分かれたら、自分が折れたほうが早いと思う。", false],
    ["頼まれごとを断ったことが、ほとんどない。", false],
    ["相手が誰でも、勝負で手加減するのは苦手だ。", true],
    ["自分が正しいと思っていても、先に謝って終わらせる。", false],
    ["人のやり方を見ていると、つい口を出したくなる。", true],
  ]],
  // 定義番号 16-20
  ["A_sympathy", [
    ["泣いている人を見ると、理由を知らなくてもつられそうになる。", false],
    ["困っている人を素通りすると、あとで後悔する。", false],
    ["人の悩みを聞いていると、内心「それで結論は？」と思うことがある。", true],
    ["元気のない人には、声をかけるようにしている。", false],
    ["相手の立場で考えるのは、正直ちょっと苦手だ。", true],
  ]],
  // 定義番号 21-25
  ["O_adventurousness", [
    ["メニューに見たことのない料理があると、つい頼んでしまう。", false],
    ["同じ店に通うより、毎回ちがう店に行ってみたい。", false],
    ["遊ぶなら、新しい人よりいつものメンバーがいい。", true],
    ["「やったことがない」は、断る理由より行く理由になる。", false],
    ["引っ越しや異動など、環境が変わることはできれば避けたい。", true],
  ]],
  // 定義番号 26-30
  ["O_imagination", [
    ["ドラマや映画の伏線を、つい自分で考察してしまう。", false],
    ["理屈で説明できない話ほど、興味をそそられる。", false],
    ["映画は、実話をもとにした作品が好きだ。", true],
    ["映画や本の結末に納得がいかないと、自分で別の結末を考える。", false],
    ["小説を読んでいると、その情景が自然と頭に浮かぶ。", false],
  ]],
  // 定義番号 31-35
  ["C_achievement", [
    ["合格点が取れても、満点でないと少し悔しい。", false],
    ["使う予定がなくても、資格や級があると取りたくなる。", false],
    ["決めた目標も、途中で「まあいいか」となりがちだ。", true],
    ["やると決めたことは、疲れていても最後までやる。", false],
    ["自分から目標を立てて、何かに取り組むほうだ。", false],
  ]],
  // 定義番号 36-40 (このファセットだけ 順方向 2 / 逆転 3)
  ["C_orderliness", [
    ["買い物は、買うものを決めてから店に行く。", false],
    ["自分の部屋は、こまめに掃除しているほうだ。", false],
    ["待ち合わせでは、相手を待たせてしまうほうだ。", true],
    ["カバンの中は、レシートや小物でごちゃごちゃだ。", true],
    ["締め切りがあるものは、直前にならないと手をつけない。", true],
  ]],
  // 定義番号 41-45
  ["N_volatility", [
    ["イラっとしたら、つい顔や態度に出てしまう。", false],
    ["人前で、こらえきれずに泣いてしまったことがある。", false],
    ["かなり腹が立っていても、周りには気づかれない。", true],
    ["カッとなって送ったメッセージを、後から消したくなったことがある。", false],
    ["人に声を荒らげた記憶が、ほとんどない。", true],
  ]],
  // 定義番号 46-50
  ["N_anxiety", [
    ["少し体調が悪いと、「大きな病気かも」と調べてしまう。", false],
    ["家を出たあと、「鍵かけたっけ」と不安になる。", false],
    ["大事な予定の前夜でも、「なんとかなる」とすぐ眠れる。", true],
    ["会話が途切れると、「つまらないと思われたかな」と気になる。", false],
    ["道に迷っても、「そのうち着く」とあまり焦らない。", true],
  ]],
];

// 表示順。値は上の「定義番号」(ファセット順の通し番号 1〜50)。
// 1 行 = 1 ページ (10 問)。各ページに 10 ファセットから 1 問ずつ入り、
// 同じ因子 (E/A/O/C/N) の質問が隣り合わないように並べている。
const DISPLAY_ORDER: readonly number[] = [
  26, 7, 38, 44, 13, 32, 1, 25, 19, 50,
  21, 8, 46, 33, 14, 45, 27, 39, 2, 20,
  47, 22, 3, 34, 15, 41, 28, 9, 40, 16,
  36, 10, 29, 11, 48, 4, 23, 17, 35, 42,
  24, 5, 31, 18, 49, 30, 37, 12, 43, 6,
];

const DEFINED: ReadonlyArray<Omit<Question, "id">> = ITEMS_BY_FACET.flatMap(
  ([facetId, items]) =>
    items.map(([text, reversed]) => ({
      text,
      facetId,
      dimension: FACET_TO_DIMENSION[facetId],
      reversed,
    })),
);

export const questionsV2: Question[] = DISPLAY_ORDER.map(
  (definitionNumber, index) => ({
    id: index + 1,
    ...DEFINED[definitionNumber - 1],
  }),
);

// ── 向き (逆転) を変えた質問の扱い ──
//
// 文だけの書き換えは採点に影響しないが、向きを変えると同じ回答でも点が逆になる。
// そのため「書き換える前の文を見て答えた回答」は、書き換える前の向きで採点する必要がある:
//   - 反映の時点で開いていた日本語版の画面 (古い文のまま、あとから回答が届く)
//   - 韓国語版 (文をまだ書き換えていない)
//
// 日本語版の画面は回答と一緒に QUESTIONS_V2_REVISION を送る。サーバーはその版の向きで採点する
// (今の版は questionsV2、古い版はその版の向き、版なしは最初の向き questionsV2Original)。
// 知らない版の回答は採点せず、エラーにする (src/lib/question-sets.ts)。
//
// 向きを変える質問を増やすとき:
//   1. ITEMS_BY_FACET の文と向きを変える
//   2. QUESTIONS_V2_REVISION を 1 つ上げる
//      (上げ忘れると、反映の時点で開いていた画面の回答が逆向きに採点される)
//   3. REVERSED_BY_REVISION に、上げる前の版を足す (今の向きと違う質問だけ)。
//      それより古い版にも、同じ質問の古い向きを足す
//   4. src/lib/question-sets.ts で、上げる前の版の回答をその版の向きで採点する
//      (足し忘れると scripts/question-set-revision-test.mjs が落ちる)

/** 日本語版 v2 の版。向きを変えるたびに上げる。 */
export const QUESTIONS_V2_REVISION = 4;

/**
 * 古い版の向きのうち、今の向きと違うもの。キーは版、その中のキーは定義番号。
 *   版 1: 2026-11-17 v2 導入時。韓国語版はこの向きのまま。
 *   版 2: 2026-11-25 定義 9 を逆転に変更。
 *   版 3: 2026-12-07 15 問の文を書き換え、うち定義 30・35 を順方向に変更。
 *   版 4: 2026-12-08 7 問の文を書き換え、うち定義 10 を順方向に変更。
 */
const REVERSED_BY_REVISION: Readonly<Record<1 | 2 | 3, Readonly<Record<number, boolean>>>> = {
  1: {
    9: false, // 「うれしいことがあると、まず誰かに話したくなる。」(順方向) だった
    10: true, // 「仲のいい相手でも、休日に何をしているかはあまり知らない。」(逆転) だった
    30: true, // 「「宝くじが当たったら」の話は、正直あまり盛り上がれない。」(逆転) だった
    35: true, // 「「5年後どうなっていたい？」と聞かれても、特に思い浮かばない。」(逆転) だった
  },
  2: {
    10: true,
    30: true,
    35: true,
  },
  3: {
    10: true,
  },
};

function questionsV2ForRevision(revision: 1 | 2 | 3): Question[] {
  const overrides = REVERSED_BY_REVISION[revision];
  return DISPLAY_ORDER.map((definitionNumber, index) => ({
    id: index + 1,
    ...DEFINED[definitionNumber - 1],
    reversed:
      overrides[definitionNumber] ?? DEFINED[definitionNumber - 1].reversed,
  }));
}

/**
 * 最初 (版 1) の向きでの定義。採点専用で、文は今の日本語版のまま (採点は文を見ない)。
 * 版を送らない古い画面からの回答と、韓国語版の回答の採点に使う。
 */
export const questionsV2Original: Question[] = questionsV2ForRevision(1);

/** 版 2 の向きでの定義。採点専用。版 3 の反映時点で開いていた日本語版の画面の回答に使う。 */
export const questionsV2Revision2: Question[] = questionsV2ForRevision(2);

/** 版 3 の向きでの定義。採点専用。版 4 の反映時点で開いていた日本語版の画面の回答に使う。 */
export const questionsV2Revision3: Question[] = questionsV2ForRevision(3);

/** 1 ファセット分の翻訳文 (上の ITEMS_BY_FACET と同じ並びの 5 問)。 */
export type QuestionV2FacetTexts = readonly [string, string, string, string, string];

/**
 * v2 の他言語版を作る。文だけを差し替え、id・出題順・ファセットは日本語版と同一にする。
 * 向き (逆転) は最初 (版 1) のものを使う。他言語の文は、日本語版で向きを変えた質問
 * (REVERSED_BY_REVISION の版 1) をまだ書き換えていないため。訳文も書き換えるときは、
 * その言語の採点も今の向きに切り替えること (src/lib/question-sets.ts)。
 */
export function localizeQuestionsV2(
  textsByFacet: Readonly<Record<FacetId, QuestionV2FacetTexts>>,
): Question[] {
  return questionsV2Original.map((base, index) => {
    const definitionNumber = DISPLAY_ORDER[index];
    return {
      ...base,
      text: textsByFacet[base.facetId][(definitionNumber - 1) % 5],
    };
  });
}
