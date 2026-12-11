// 日本語Webの結果アップグレード（¥899）で、7問のあとの宝箱の値札の画面を出し分ける（A/B、2026-12-11〜）。
//
// - current: 本番のこれまでの画面。通常価格¥1,398から¥499クーポンで¥899。値札の絵と回る特典カード、下に「あとで決める」。
// - refined: 通常価格¥2,198から¥1,299クーポンで¥899（2026-12-11の本人判断、docs/COMMERCE_CATALOG.md）。
//   値札の絵は上へ消えて「クーポン適用で5つの特典が ／ ¥899」の金の見出しになり、特典は回るカードのまま。
//   左上の戻るボタンで閉じ、購入ボタンの下は返金保証と購入人数の2行（完全版の宝箱と同じ作り）。
// 請求額（¥899）・商品・買い切り・Stripeの決済画面は両群で同じ。特典ルーレット・LINE・韓国語は対象外。
//
// 群: `${VERSION}:${ownerToken}` を UTF-8 にして SHA-256 で計算し、先頭バイトが奇数なら refined、偶数なら current。
//   ownerToken がないとき、または計算できないときは current。ブラウザ（画面）とサーバー（決済の記録）で同じ計算をする。
// 計測: 新しいイベントは足さない。決済画面の作成（Stripe Session と checkout_session_created）の metadata
//   `result_upgrade_screen` に群を記録し、refined は `price_display_version` にも値札の版を記録する。
//   判定は、7問を答え終えた人（result_upgrades）を owner_token から群に分け、¥899の購入率を人単位で比べる。
// 止め方: ビルド時の環境変数 NEXT_PUBLIC_RESULT_UPGRADE_SCREEN_TEST=off で全員 current（再デプロイが必要）。
export const RESULT_UPGRADE_SCREEN_TEST_VERSION = "ja_result_upgrade_screen_v1_20261211";

export type ResultUpgradeScreen = "current" | "refined";

export async function resultUpgradeScreenFor(
  ownerToken: string | null | undefined,
): Promise<ResultUpgradeScreen> {
  if (process.env.NEXT_PUBLIC_RESULT_UPGRADE_SCREEN_TEST === "off") return "current";
  const token = (ownerToken ?? "").trim();
  if (!token || typeof crypto === "undefined" || !crypto.subtle) return "current";
  try {
    const bytes = new TextEncoder().encode(`${RESULT_UPGRADE_SCREEN_TEST_VERSION}:${token}`);
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    return digest[0] % 2 === 1 ? "refined" : "current";
  } catch {
    return "current";
  }
}
