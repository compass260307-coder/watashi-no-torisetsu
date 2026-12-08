// 自己診断結果ページの鍵のカードと上部バーの見せ方。本番では常に lock。gift はローカルの見本専用。
//
// - lock（本番）: 鍵のマーク・「今すぐロックを解除」「ここから先には、〜が書かれています。」「今すぐアクセス」。
// - gift（見本）: 宝箱の演出と気持ちをつなげるため、贈り物の見せ方にそろえる。
//   鍵のカードは「あなたへのプレゼントがあります」「〜をふくむ、特典が入っています。」「特典を受け取る」、
//   （数は書かない。2026-12-01 本人の指定で「7つの」を外した）
//
// 日本語の見本は ?previewType=型&previewLock=1&ctaStyle=gift で切り替える。

export type LockCtaStyle = "lock" | "gift";

export const LOCK_GIFT_TITLE = "あなたへのプレゼントがあります";
export const LOCK_GIFT_CTA = "特典を受け取る";

// 鍵の入口（計測の source）ごとの中身。今の「ここから先には、〜が書かれています。」の〜と同じ言葉にする。
const LOCK_GIFT_CONTENT: Readonly<Record<string, string>> = {
  love_payoff_card: "あなたの恋愛の続き",
  love_endure_card: "恋人が言えずにいる気持ち",
  career_fit_card: "あなたに合う働き方と避けたい職場",
  career_relations_card: "職場の人間関係のつくり方",
  moshimo_card: "予想外の瞬間に出るあなたの本性",
  friend_dislike_card: "友達から誤解されやすいポイント",
  relations_card: "周りの人が言えずにいること",
  scene_caution_card: "シーン別のつまずきポイント",
  caution_lock_card: "残りの注意点と対処法",
  bigdata_lock_card: "114万人の中のあなた",
};

/** 鍵の入口ごとの中身の言葉。 */
export function lockGiftContent(source: string): string {
  return LOCK_GIFT_CONTENT[source] ?? "診断結果の続き";
}

/** 鍵のカードの説明（贈り物の見せ方）。 */
export function lockGiftBody(source: string): string {
  return `${lockGiftContent(source)}をふくむ、特典が入っています。`;
}

/** 見本の URL の ctaStyle から見せ方を決める。本番では常に lock。 */
export function lockCtaStyleFromParam(value: unknown): LockCtaStyle {
  if (process.env.NODE_ENV === "production") return "lock";
  return value === "gift" ? "gift" : "lock";
}
