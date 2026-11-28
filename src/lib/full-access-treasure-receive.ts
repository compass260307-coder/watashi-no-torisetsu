// 完全版の宝箱で、クーポンが出たあとの進み方の出し分け（A/B。2026-11-28〜）。
//
// 背景: 宝箱を開けたあと「受け取る」を押さずに終わり、値段を見ないまま離れる人が少なくない
//   （ページ末尾の宝箱の小窓から入った人で特に多い）。
//   押す手間をなくして値下げまで続けて見せると、購入が増えるかを確かめる。
//
// - tap（従来）: クーポンが出たら「受け取る」ボタンを出し、押すと値下げの演出へ進む。
// - auto（新）: 「受け取る」ボタンは出さない。クーポンが浮かび上がって少し見せたあと、そのまま値下げの演出へ進む。
//   自分で進めたわけではないので、値下げの演出の間も左上の戻るボタンを出したままにする（tap では出さない）。
//   宝箱を開けるまで・値札と特典の画面は、どちらも同じ。
//
// 群 = sha256(`${VERSION}:${ownerToken}`) の先頭バイトが奇数なら auto、偶数なら tap。
//   本人を特定できないとき・計算できないときは tap。並び終わったあとの動き（full-access-treasure-motion.ts）や
//   ページ末尾の宝箱の小窓（full-access-promo-chest-test.ts）とは別の文字列で分けるので、互いに独立に半々になる。
// 計測: 新しいイベント名は足さない。宝箱の paywall_viewed と paywall_plan_viewed（placement: "treasure"）の
//   metadata に treasure_receive / treasure_receive_test を付ける。
//   - auto の step: "coupon_received" は「押した」ではなく「値下げの演出へ進んだ」時点で送る。
//     そのため「受け取った人の割合」は群の間で比べない。
//   - auto で値下げの演出の間に戻った人は、step: "closed" の stage が "pricing" になる（tap では起きない）。
//   - 判定は、宝箱を見た人を owner_token で群に分け、購入ボタン・決済画面・購入を人単位で比べる。
// やめるとき: fullAccessTreasureReceiveFor が常にどちらかを返すようにする。

export const FULL_ACCESS_TREASURE_RECEIVE_TEST_VERSION = "ja_full_access_treasure_receive_v1_20261128";

export type FullAccessTreasureReceive = "tap" | "auto";

export async function fullAccessTreasureReceiveFor(ownerToken: string | null | undefined): Promise<FullAccessTreasureReceive> {
  if (!ownerToken) return "tap";
  try {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) return "tap";
    const data = new TextEncoder().encode(`${FULL_ACCESS_TREASURE_RECEIVE_TEST_VERSION}:${ownerToken}`);
    const digest = new Uint8Array(await subtle.digest("SHA-256", data));
    return digest[0] % 2 === 1 ? "auto" : "tap";
  } catch {
    return "tap";
  }
}
