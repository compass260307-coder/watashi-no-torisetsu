// 完全版の宝箱で、クーポンが出たあとの進み方。
//
// - tap: クーポンが出たら「受け取る」ボタンを出し、押すと値下げの演出へ進む。
// - auto: 「受け取る」ボタンは出さない。クーポンが浮かび上がって少し見せたあと、そのまま値下げの演出へ進む。
//   自分で進めたわけではないので、値下げの演出の間も左上の戻るボタンを出したままにする（tap では出さない）。
//   宝箱を開けるまで・値札と特典の画面は、どちらも同じ。
//
// 2026-11-29 13:52〜11-30 に tap / auto を半々に出し分けた（A/B。ja_full_access_treasure_receive_v1_20261128、
//   群 = sha256(`${VERSION}:${ownerToken}`) の先頭バイトが奇数なら auto、偶数なら tap）。
//   auto は値札まで進む人を増やしたが、購入ボタン・購入は増えなかったため、本人の判断により 2026-11-30 から全員 tap にした。
//   過去の出し分けを集計し直すときは、上の計算で群を再現する。
//   （auto の群は step: "coupon_received" を「値下げの演出へ進んだ」時点で送っていたので、
//    その期間の「受け取った人の割合」は群の間で比べない。）
// 計測: 宝箱の paywall_viewed と paywall_plan_viewed（placement: "treasure"）の metadata.treasure_receive は残す
//   （全員 "tap"）。出し分けの印だった treasure_receive_test は、全員 tap にした時点から付けない。

export type FullAccessTreasureReceive = "tap" | "auto";

/** 本番で出す進み方。auto は確認ページ（/dev/full-access-treasure-preview）で見比べるためだけに残している。 */
export const FULL_ACCESS_TREASURE_RECEIVE: FullAccessTreasureReceive = "tap";
