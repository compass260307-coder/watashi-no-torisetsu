// 日本語Webの完全版の特典ルーレットで、盤を出し分ける（A/B、値札の画面のテストが終わってから始める）。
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
// 止め方: NEXT_PUBLIC_FULL_ACCESS_ROULETTE_TEST=off を設定して再ビルド・再デプロイすると、全員 current になる。
export const FULL_ACCESS_ROULETTE_TEST_VERSION = "ja_full_access_roulette_v1";

export type FullAccessRouletteStyle = "current" | "polished";

export async function fullAccessRouletteStyleFor(
  ownerToken: string | null | undefined,
): Promise<FullAccessRouletteStyle> {
  if (!ownerToken || process.env.NEXT_PUBLIC_FULL_ACCESS_ROULETTE_TEST === "off") return "current";
  try {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) return "current";
    const input = new TextEncoder().encode(`${FULL_ACCESS_ROULETTE_TEST_VERSION}:${ownerToken}`);
    const digest = await subtle.digest("SHA-256", input);
    return new Uint8Array(digest)[0] % 2 === 1 ? "polished" : "current";
  } catch {
    return "current";
  }
}
