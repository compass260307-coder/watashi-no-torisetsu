// 自己診断結果ページの末尾に置くもの。
//
// - card（従来）: 7つの解放内容を並べた課金カード。「全ての結果をアンロック →」で宝箱の演出を開く。
// - chest: 宝箱の演出の最初の場面を小窓として置く。押すと、そのまま全画面に広がって宝箱が開く。
//
// 2026-11-27〜11/29 に card / chest を半々に出し分けた（A/B。ja_full_access_promo_chest_v1_20261127、
//   群 = sha256(`${VERSION}:${ownerToken}`) の先頭バイトが奇数なら chest）。
//   押す人・宝箱を開く人は chest が大きく上回り、購入は下回らなかったため、本人の判断により 2026-11-29 から全員 chest にした。
//   過去の出し分けを集計し直すときは、上の計算で群を再現する。
// 対象: 日本語の自己診断結果ページで、末尾のカードが宝箱を開く条件（日本円の完全版の見積もり）を満たす人。
//   友達診断ページの末尾（回答2人以上・未購入）も、2026-12-02 の本人の指示で全員 chest にした（出し分けはしていない）。
//   それまでは価格を出さずに宝箱を開くカードだった。
// 計測: 末尾が画面に入った paywall_viewed（placement: "inline"）の metadata.promo_chest_arm は残す（全員 "chest"）。
//   ページは metadata.page（me／tako）と surface で分かる。
//   出し分けの印だった promo_chest_test は、全員 chest にした時点から付けない。
//   押した記録は従来どおり paywall_scroll_clicked の metadata.entry = "promo_chest"
//   （入口の名前 source は、自己診断結果ページが promo_chest、友達診断ページが従来どおり tako_promo_card）。

/** 出し分けをしていた期間の版名。過去の記録（metadata.promo_chest_test）の集計用に残す。 */
export const FULL_ACCESS_PROMO_CHEST_TEST_VERSION = "ja_full_access_promo_chest_v1_20261127";

export type FullAccessPromoChestArm = "card" | "chest";

/** 本番で出すもの。card は見本表示（?promoChest=card）で見比べるためだけに残している。 */
export const FULL_ACCESS_PROMO_CHEST_ARM: FullAccessPromoChestArm = "chest";
