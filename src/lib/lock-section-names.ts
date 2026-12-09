// 自己診断結果ページの鍵つきの本文の中身の名前。キーは計測の入口（paywall source）。
// 言葉は、それぞれの鍵のカードの「ここから先には、〜が書かれています。」に合わせる。
// 使う場所:
//   - 宝箱の値札の先頭のカードの見出し（〜を解放）: components/result/FullAccessTreasure.tsx
//   - 鍵から来た人の決済画面の出し分け: lib/checkout-key-copy-test.ts
export const LOCK_SECTION_NAMES: Readonly<Record<string, string>> = {
  love_payoff_card: "あなたの恋愛の続き",
  love_endure_card: "恋人の言えない本音",
  career_fit_card: "あなたに合う働き方",
  career_relations_card: "職場の人間関係のコツ",
  scene_caution_card: "シーン別の注意点",
  moshimo_card: "とっさに出る本性の章",
  friend_dislike_card: "誤解されやすい点",
  relations_card: "周りの人の本音",
  caution_lock_card: "残りの注意点と対処法",
  bigdata_lock_card: "116万人の中のあなた",
};

export function lockSectionName(source: string | null | undefined): string | null {
  if (!source || !Object.prototype.hasOwnProperty.call(LOCK_SECTION_NAMES, source)) return null;
  return LOCK_SECTION_NAMES[source];
}
