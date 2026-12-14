import "server-only";
import { createHash } from "node:crypto";

// 日本語版完全版の決済画面（Stripe Checkout）の商品画像の出し分け（A/B）。
// 対象: 日本語版の完全版の通常購入。決済後の戻り先は問わない。
// 群 = sha256(`${VERSION}:${ユーザーID}`) の先頭バイトが奇数なら perks（10個の特典の絵）、
//   偶数なら current（従来の絵）。同じ人はいつも同じ絵になり、ユーザーIDが無い場合は従来の絵を使う。
// 計測: Stripe Session と checkout_session_created の metadata に checkout_image_test（版）と
//   checkout_image（群）を付ける。決済画面に来てから12時間以内の完全版購入率を人単位で比べる。
// 止め方: 環境変数 CHECKOUT_IMAGE_TEST=off で全員従来の絵に戻し、群は記録しない。
export const CHECKOUT_IMAGE_TEST_VERSION = "ja_checkout_image_v1_20261214";
export const CHECKOUT_IMAGE_PERKS_PATH = "/checkout/full-access-perks-wide-v2.webp";

export type CheckoutImageArm = "current" | "perks";

export function checkoutImageArm(userId: string): CheckoutImageArm {
  const digest = createHash("sha256").update(`${CHECKOUT_IMAGE_TEST_VERSION}:${userId}`, "utf8").digest();
  return digest[0] % 2 === 1 ? "perks" : "current";
}

/** 対象外（条件に合わない・止めている・ユーザーIDが無い）なら null。 */
export function checkoutImageAssignment({
  eligible,
  userId,
}: {
  eligible: boolean;
  userId: string | null;
}) {
  if (!eligible || !userId || process.env.CHECKOUT_IMAGE_TEST === "off") return null;
  const arm = checkoutImageArm(userId);
  return {
    arm,
    imagePath: arm === "perks" ? CHECKOUT_IMAGE_PERKS_PATH : null,
    metadata: {
      checkout_image_test: CHECKOUT_IMAGE_TEST_VERSION,
      checkout_image: arm,
    },
  };
}
