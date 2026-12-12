// 日本語Webの完全版の特典ルーレットで、盤を出し分ける（A/B、2026-12-11〜12-12、終了・全員 current）。
//
// 背景: 盤の絵と止め方を本人と直した版（2026-12-11）を、今の盤と比べる。
// - current: 本番の今の盤。押すと 9.5秒・10回転で自動で止まる。
// - polished: 2行の丸い太字の絵。押すと回り続け、「ストップ！」（黄）か盤を押すと 6秒かけて大当たりに止まる。
//   自分では止まらない。低い・横長の画面では、針の先が見出しに重ならない大きさまで盤を小さくする。
// 商品・価格・クーポン（全員 ¥800 OFF・全員が大当たり）は両群で同じ。盤の絵が ¥800 用だけなので、
// ¥800 以外のクーポンのときは群に関係なく current と同じ動きになる。
//
// 対象: 自己診断結果ページと友達診断ページの完全版の特典ルーレット。同じ人はどちらのページでも同じ群になる。
// 群: `${VERSION}:${ownerToken}` を UTF-8 にして SHA-256 で計算し、先頭バイトが奇数なら polished、偶数なら current。
//   ownerToken がないとき、または計算できないときは current。
// 計測: 宝箱の paywall_viewed と paywall_plan_viewed（closed 以外の step）の metadata.roulette_style に群を記録する。
// 判定: 宝箱のモーダルを見た人（paywall_viewed、placement: modal）を人単位で群に分け、完全版の購入率を比べる。
//   補助に、回した率（step: chest_opened）とクーポンを受け取った率（step: coupon_received）を見る。
export const FULL_ACCESS_ROULETTE_TEST_VERSION = "ja_full_access_roulette_v1";

export type FullAccessRouletteStyle = "current" | "polished";

// 2026-12-12 に終了（本人の判断）: 全員を current（今の盤）にする。12/11 14:48〜12/12 11:33 JST で、宝箱のモーダルを
//   見た人のうちクーポンを受け取った率は current 50.2%（293/584）、polished 46.7%（270/578）、両側 p=0.24。
//   12時間以内の購入率は 2.1%（7/339）と 2.0%（7/344）。polished に良い兆しが無いため、12/26 の判定を待たずに
//   current に決めた。polished が下だと決まったわけではない。群の計算はやめ、計測の roulette_style は current だけになる。
//   polished の盤は確認ページで見比べるために残す。呼び出し側（本人ごとに群を求める作り）はそのまま使えるよう、引数は残す。
export async function fullAccessRouletteStyleFor(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  ownerToken: string | null | undefined,
): Promise<FullAccessRouletteStyle> {
  return "current";
}
