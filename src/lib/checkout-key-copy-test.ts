import "server-only";
import { createHash } from "node:crypto";
import { lockSectionName } from "./lock-section-names";

// 鍵から来た人の決済画面（Stripe Checkout）の文言の出し分け（A/B。2026-12-02〜、本人の明示判断）。
//
// 背景（2026-12-02 の集計）: 「恋愛の続き」などの鍵から決済画面へ来た人は、上部バーから来た人より買い切る割合が低い。
//   年代で分けても差は残る。鍵の人は続きを読みたくて押しているのに、決済画面の商品名
//   「7つの特典すべて｜買い切り・30日返金保証」と支払いボタンの上の一言には、読みたかった中身が出てこない。
//
// - plain（従来）: 商品名と支払いボタンの上の一言は、ふだんの日本語版完全版と同じ。
// - key: 押した鍵の中身の名前（lib/lock-section-names.ts）を入れる。
//     商品名「〜＋7つの特典｜買い切り」、支払いボタンの上「お支払い後すぐ、〜が読めます。自動更新・追加請求はありません。」
//   価格・請求額・商品の中身・クーポン・支払い方法は変えない。
//
// 対象: 日本語版・完全版の通常購入（差額購入・結果アップグレードではない）で、結果ページへ戻る決済画面のうち、
//   入口（paywall source）が鍵つきの本文9か所のどれか。それ以外は出し分けの外（記録も付けない）。
// 群 = sha256(`${VERSION}:${ユーザーID}`) の先頭バイトが奇数なら key、偶数なら plain。同じ人はいつも同じ見せ方。
//   ほかの出し分け（鍵のカード ja_self_lock_cta_v1_20261201 など）とは別の文字列で分けるので、互いに独立に半々になる。
// 計測: 対象の決済画面だけ、Stripe Session と checkout_session_created の metadata に
//   checkout_key_copy_test（版）と checkout_key_copy（plain／key）を付ける。key の群は checkout_display_version も
//   KEY_DISPLAY_VERSION にする。購入は purchase_completed と stripe_session_id で突き合わせる。
//   判定は、対象の決済画面まで来た人の購入率（人単位）を群で比べる。
// 止め方: 環境変数 CHECKOUT_KEY_COPY_TEST=off で全員 plain（記録も付けない）。
export const CHECKOUT_KEY_COPY_TEST_VERSION = "ja_checkout_key_copy_v1_20261202";
export const CHECKOUT_KEY_COPY_DISPLAY_VERSION = "ja_full_access_checkout_key_copy_v1_20261202";

export type CheckoutKeyCopyArm = "plain" | "key";

export type CheckoutKeyCopyAssignment = {
  arm: CheckoutKeyCopyArm;
  /** key の群で使う文言。plain の群では null（従来の文言を使う）。 */
  copy: { productName: string; submitMessage: string } | null;
  metadata: Record<string, string>;
};

export function checkoutKeyCopyArm(userId: string): CheckoutKeyCopyArm {
  const digest = createHash("sha256").update(`${CHECKOUT_KEY_COPY_TEST_VERSION}:${userId}`).digest();
  return digest[0] % 2 === 1 ? "key" : "plain";
}

export function keyCheckoutCopy(sectionName: string): { productName: string; submitMessage: string } {
  return {
    productName: `${sectionName}＋7つの特典｜買い切り`,
    submitMessage: `お支払い後すぐ、${sectionName}が読めます。**自動更新・追加請求はありません。**`,
  };
}

/** 対象外（条件に合わない・止めている・ユーザーIDが無い）なら null。 */
export function checkoutKeyCopyAssignment({
  eligible,
  paywallSource,
  userId,
}: {
  eligible: boolean;
  paywallSource: string;
  userId: string | null;
}): CheckoutKeyCopyAssignment | null {
  if (!eligible || !userId || process.env.CHECKOUT_KEY_COPY_TEST === "off") return null;
  const sectionName = lockSectionName(paywallSource);
  if (!sectionName) return null;
  const arm = checkoutKeyCopyArm(userId);
  return {
    arm,
    copy: arm === "key" ? keyCheckoutCopy(sectionName) : null,
    metadata: {
      checkout_key_copy_test: CHECKOUT_KEY_COPY_TEST_VERSION,
      checkout_key_copy: arm,
      ...(arm === "key" ? { checkout_display_version: CHECKOUT_KEY_COPY_DISPLAY_VERSION } : {}),
    },
  };
}
