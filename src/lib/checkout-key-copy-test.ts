import "server-only";
import { lockSectionName } from "./lock-section-names";

// 鍵から来た人の決済画面（Stripe Checkout）の文言の出し分け（A/B。2026-12-02〜12-04、本人の明示判断。終了・全員 key）。
//
// - plain（従来）: 商品名と支払いボタンの上の一言は、ふだんの日本語版完全版と同じ。
// - key: 押した鍵の中身の名前（lib/lock-section-names.ts）を入れる。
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
// 終了（2026-12-04、本人の判断）: 決済画面まで来た人の購入率が key の群で高めだったので、対象の全員を key にする。
//   出し分けをしていた間は sha256(`${VERSION}:${ユーザーID}`) の先頭バイトが奇数なら key、偶数なら plain だった。
//   集計し直すときは、この式で群を再現し、終了の本番反映までに絞る。終了後の記録は全員 checkout_key_copy=key になる。
export const CHECKOUT_KEY_COPY_TEST_VERSION = "ja_checkout_key_copy_v1_20261202";
export const CHECKOUT_KEY_COPY_DISPLAY_VERSION = "ja_full_access_checkout_key_copy_v4_20261208";

export type CheckoutKeyCopyArm = "plain" | "key";

export type CheckoutKeyCopyAssignment = {
  arm: CheckoutKeyCopyArm;
  /** key の群で使う文言。plain の群では null（従来の文言を使う）。 */
  copy: { productName: string; submitMessage: string } | null;
  metadata: Record<string, string>;
};

export function checkoutKeyCopyArm(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  userId: string,
): CheckoutKeyCopyArm {
  return "key";
}

export function keyCheckoutCopy(sectionName: string): { productName: string; submitMessage: string } {
  return {
    productName: `${sectionName}＋10個の特典｜買い切り`,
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
