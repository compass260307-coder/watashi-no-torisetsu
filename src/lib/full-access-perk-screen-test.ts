// 日本語Webの完全版の宝箱で、特典10個の値札の画面を出し分ける（A/B、2026-12-09〜12-11、終了・全員 refined）。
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
export const FULL_ACCESS_PERK_SCREEN_TEST_VERSION = "ja_full_access_perk_screen_v1_20261209";

export type FullAccessPerkScreen = "current" | "refined";

// 2026-12-11 に終了（本人の判断）: 全員を refined にする。12/9 17:37〜12/11 14:01 JST で、値札を見た人の購入率は
//   current 4.36%（36/826）、refined 5.86%（47/802）。差は有意ではない（両側 p=0.17）が、商品・価格は同じで
//   見た目と文言だけの違いなので、12/15 の判定を待たずに refined に決めた。上がった大きさは未確認として扱う。
//   群の計算はやめ、計測の perk_screen は refined だけになる。current の画面は確認ページで見比べるために残す。
//   呼び出し側（本人ごとに群を求める作り）はそのまま使えるよう、引数は残す。
export async function fullAccessPerkScreenFor(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  ownerToken: string | null | undefined,
): Promise<FullAccessPerkScreen> {
  return "refined";
}
