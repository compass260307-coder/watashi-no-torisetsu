import "server-only";
import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";

// 日本語版完全版の決済画面の出し分け（A/B）。
// - stripe: Stripe の決済画面へ移る（従来の形）。
// - sheet: 値札の画面の上に、自分たちの決済シートを出す。
//   価格・請求額・商品の中身は変えない。
// 対象: 日本語版の完全版の通常購入で、シートに対応した画面から押した人。条件は両方の群で同じにする。
// 群 = sha256(`${VERSION}:${ユーザーID}`) の先頭バイトが奇数なら sheet、偶数なら stripe。同じ人はいつも同じ群になる。
// 計測: Stripe Session・checkout_requested・checkout_session_created の metadata に
//   checkout_ui_test（版）と checkout_ui_arm（群）を付ける。checkout_ui=sheet は実際にシートを使った決済。
//   シートを開けず Stripe の決済画面へ切り替えた決済は、sheet の群のまま checkout_ui_fallback=1 を付ける。
// 判定: 最初に決済へ進んでから12時間以内に完全版を買った人の割合を、割り当てた群のまま人単位で比べる。
// 切り替え: 環境変数 CHECKOUT_SHEET。test = 半々、on = 全員シート（群は記録しない）、
//   それ以外（未設定を含む）= 全員 Stripe の決済画面。止めるときは off にして再デプロイする。
export const CHECKOUT_UI_TEST_VERSION = "ja_checkout_ui_v1_20261224";

export type CheckoutUiArm = "stripe" | "sheet";

export function checkoutUiArm(userId: string): CheckoutUiArm {
  const digest = createHash("sha256").update(`${CHECKOUT_UI_TEST_VERSION}:${userId}`, "utf8").digest();
  return digest[0] % 2 === 1 ? "sheet" : "stripe";
}

export function checkoutUiAssignment({
  eligible,
  userId,
  fallback,
}: {
  eligible: boolean;
  userId: string | null;
  /** シートを開けず、Stripe の決済画面で作り直す決済。 */
  fallback: boolean;
}): { useSheet: boolean; metadata: Record<string, string> } {
  const mode = process.env.CHECKOUT_SHEET;
  if (!eligible || !userId || (mode !== "on" && mode !== "test")) {
    return { useSheet: false, metadata: {} };
  }
  const arm = mode === "test" ? checkoutUiArm(userId) : "sheet";
  return {
    useSheet: arm === "sheet" && !fallback,
    metadata: {
      ...(mode === "test"
        ? { checkout_ui_test: CHECKOUT_UI_TEST_VERSION, checkout_ui_arm: arm }
        : {}),
      ...(arm === "sheet" && fallback ? { checkout_ui_fallback: "1" } : {}),
    },
  };
}

// Preview では決済を開始したデプロイに戻し、本番では正規ドメインを使う。
export function getCheckoutBaseUrl(request: NextRequest): string {
  return process.env.VERCEL_ENV === "preview"
    ? request.nextUrl.origin
    : process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
}
