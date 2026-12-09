// 日本語Webの完全版の宝箱で、特典10個の値札の画面を出し分ける（A/B、2026-12-09）。
//
// 背景: 値札の画面の文言と見た目を本人と直した版（2026-12-09）を、今の画面と比べる。
// - current: 本番の今の画面。
// - refined: 見出しは「クーポン適用で10個の特典が」。特典の名前と並びを変え、番号の丸を外す。
//   カードを押せる案内は5秒で消え、購入ボタンには「全ての機能をアンロック」と表示する。
// 商品・価格・クーポンは両群で同じ。
//
// 対象: 自己診断結果ページと友達診断ページの完全版の宝箱の値札。同じ人はどちらのページでも同じ群になる。
// 群: `${VERSION}:${ownerToken}` を UTF-8 にして SHA-256 で計算し、先頭バイトが奇数なら refined、偶数なら current。
//   ownerToken がないとき、または計算できないときは current。
// 計測: 宝箱の paywall_viewed と paywall_plan_viewed の metadata.perk_screen に群を記録する。
// 判定: 値札を見た人（step: coupon_received）を人単位で群に分け、購入ボタンを押す率と購入率を比べる。
// 止め方: NEXT_PUBLIC_FULL_ACCESS_PERK_SCREEN_TEST=off を設定して再ビルド・再デプロイすると、全員 current になる。
export const FULL_ACCESS_PERK_SCREEN_TEST_VERSION = "ja_full_access_perk_screen_v1_20261209";

export type FullAccessPerkScreen = "current" | "refined";

export async function fullAccessPerkScreenFor(
  ownerToken: string | null | undefined,
): Promise<FullAccessPerkScreen> {
  if (!ownerToken || process.env.NEXT_PUBLIC_FULL_ACCESS_PERK_SCREEN_TEST === "off") return "current";
  try {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) return "current";
    const input = new TextEncoder().encode(`${FULL_ACCESS_PERK_SCREEN_TEST_VERSION}:${ownerToken}`);
    const digest = await subtle.digest("SHA-256", input);
    return new Uint8Array(digest)[0] % 2 === 1 ? "refined" : "current";
  } catch {
    return "current";
  }
}
