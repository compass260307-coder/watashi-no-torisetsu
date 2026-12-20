import ja from "../i18n/catalog/self-v2/ja.json" with { type: "json" };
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

type Item = readonly [key: keyof typeof ja, reversed: boolean];

const ITEMS_BY_FACET: ReadonlyArray<readonly [FacetId, readonly Item[]]> = [
  // 定義番号 1-5
  ["E_assertiveness", [
    ["q1", false],
    ["q2", false],
    ["q3", true],
    ["q4", false],
    ["q5", true],
  ]],
  // 定義番号 6-10 (定義番号 9 は 2026-11-25 に順方向 → 逆転、定義番号 10 は 2026-12-08 に逆転 → 順方向に変えた。順 3 / 逆転 2)
  ["E_warmth", [
    ["q6", false],
    ["q7", false],
    ["q8", true],
    ["q9", true],
    ["q10", false],
  ]],
  // 定義番号 11-15 (定義番号 13 は 2026-12-05 に「相手が誰でも」を外す文だけの書き換え。向きは同じ)
  ["A_cooperation", [
    ["q11", false],
    ["q12", false],
    ["q13", true],
    ["q14", false],
    ["q15", true],
  ]],
  // 定義番号 16-20
  ["A_sympathy", [
    ["q16", false],
    ["q17", false],
    ["q18", true],
    ["q19", false],
    ["q20", true],
  ]],
  // 定義番号 21-25
  ["O_adventurousness", [
    ["q21", false],
    ["q22", false],
    ["q23", true],
    ["q24", false],
    ["q25", true],
  ]],
  // 定義番号 26-30
  ["O_imagination", [
    ["q26", false],
    ["q27", false],
    ["q28", true],
    ["q29", false],
    ["q30", false],
  ]],
  // 定義番号 31-35
  ["C_achievement", [
    ["q31", false],
    ["q32", false],
    ["q33", true],
    ["q34", false],
    ["q35", false],
  ]],
  // 定義番号 36-40 (このファセットだけ 順方向 2 / 逆転 3)
  ["C_orderliness", [
    ["q36", false],
    ["q37", false],
    ["q38", true],
    ["q39", true],
    ["q40", true],
  ]],
  // 定義番号 41-45
  ["N_volatility", [
    ["q41", false],
    ["q42", false],
    ["q43", true],
    ["q44", false],
    ["q45", true],
  ]],
  // 定義番号 46-50
  ["N_anxiety", [
    ["q46", false],
    ["q47", false],
    ["q48", true],
    ["q49", false],
    ["q50", true],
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

const DEFINED = ITEMS_BY_FACET.flatMap(([facetId, items]) =>
  items.map(([key, reversed]) => ({
    key, facetId, dimension: FACET_TO_DIMENSION[facetId], reversed,
  })),
);

function makeQuestions(texts: typeof ja, overrides: Readonly<Record<number, boolean>>): Question[] {
  return DISPLAY_ORDER.map((number, index) => {
    const { key, facetId, dimension, reversed } = DEFINED[number - 1];
    return { id: index + 1, text: texts[key], facetId, dimension, reversed: overrides[number] ?? reversed };
  });
}

export const questionsV2 = makeQuestions(ja, {});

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
//   1. self-v2/ja.json の文と ITEMS_BY_FACET の向きを変える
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
  return makeQuestions(ja, REVERSED_BY_REVISION[revision]);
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

// 翻訳キーは表示位置でなく定義番号。旧版の翻訳を現行版の向きで採点しない。
export function localizeQuestionsV2(
  texts: typeof ja,
  revision: 1 | typeof QUESTIONS_V2_REVISION,
): Question[] {
  return makeQuestions(texts, revision === 1 ? REVERSED_BY_REVISION[1] : {});
}
