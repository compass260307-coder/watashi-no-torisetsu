import "server-only";
import { createHash } from "node:crypto";
import { lockSectionName } from "./lock-section-names";

// 鍵から来た人の決済画面（Stripe Checkout）の文言の出し分け（A/B）。
//
// - plain（出し分けなし）: 商品名と支払いボタンの上の一言は、ふだんの日本語版完全版と同じ。
// - key: 押した鍵の中身の名前（lib/lock-section-names.ts）を入れる。
//   価格・請求額・商品の中身・クーポン・支払い方法は変えない。
//
// 対象: 日本語版・完全版の通常購入（差額購入・結果アップグレードではない）で、結果ページへ戻る決済画面のうち、
//   入口（paywall source）が鍵つきの本文（lib/lock-section-names.ts の10か所）のどれか。それ以外は出し分けの外（記録も付けない）。
// 群 = sha256(`${VERSION}:${ユーザーID}`) の先頭バイトが奇数なら key、偶数なら plain。同じ人はいつも同じ見せ方。
//   ほかの出し分けとは別の文字列で分けるので、互いに独立に半々になる。
// 計測: 対象の決済画面だけ、Stripe Session と checkout_session_created の metadata に
//   checkout_key_copy_test（版）と checkout_key_copy（plain／key）を付ける。key の群は checkout_display_version も
//   KEY_DISPLAY_VERSION にする。購入は payment_history の stripe_session_id で突き合わせる。
//   判定は、対象の決済画面まで来た人の購入率（人単位）を群で比べる。
// 止め方: 環境変数 CHECKOUT_KEY_COPY_TEST=off で全員 plain（記録も付けない）。
//
// これまで:
// - 1回目（v1、2026-12-02〜12-04）: 版 ja_checkout_key_copy_v1_20261202 で同じ形の出し分けをした。購入率が key の群で
//   高めだったので、本人の判断で対象の全員を key にした（12-04〜12-12 は全員 key、記録は checkout_key_copy=key）。
//   集計し直すときは、v1 の版の文字列で群を再現し、終了の本番反映までに絞る。
// - 2回目（v2、2026-12-12〜）: 本人の明示判断で、出し分けをしない形（plain）と今の形（key）をもう一度比べる。
//   1回目の群を引きずらないよう、版を変えて分け直す。期間は本番反映から2週間を目安に、本人の判断で終える。
// - 2026-12-14 に2回目を終了（本人の判断）: 対象の全員を plain（従来の文言）にする。
//   12/12 15:07:58〜12/14 13:32 JST で、決済画面から12時間以内に完全版を買った人は key 2/44（4.5%）、plain 8/44（18.2%）、
//   p=0.04（取得時点までの全員では key 4/50、plain 10/52、p=0.10）。予定の2週間の途中だが、定義では差が出なくても
//   plain に寄せる決まりで、どちらでも行き先が同じため終えた。終了後は群を計算せず、記録（checkout_key_copy_test・
//   checkout_key_copy）も付けない。key の文言（keyCheckoutCopy）は集計し直すときの参照用に残す。
export const CHECKOUT_KEY_COPY_TEST_VERSION = "ja_checkout_key_copy_v2_20261212";
export const CHECKOUT_KEY_COPY_DISPLAY_VERSION = "ja_full_access_checkout_key_copy_v4_20261208";

const TEST_ENDED = true;

export type CheckoutKeyCopyArm = "plain" | "key";

export type CheckoutKeyCopyAssignment = {
  arm: CheckoutKeyCopyArm;
  /** key の群で使う文言。plain の群では null（従来の文言を使う）。 */
  copy: { productName: string; submitMessage: string } | null;
  metadata: Record<string, string>;
};

export function checkoutKeyCopyArm(userId: string): CheckoutKeyCopyArm {
  const digest = createHash("sha256").update(`${CHECKOUT_KEY_COPY_TEST_VERSION}:${userId}`, "utf8").digest();
  return digest[0] % 2 === 1 ? "key" : "plain";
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
  // 2026-12-14 に終了: 全員 plain（従来の文言）で、記録も付けない。
  if (TEST_ENDED) return null;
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
