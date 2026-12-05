// 日本語Webの完全版で、¥800 OFFクーポンを渡す演出の出し分け（A/B。2026-12-05〜）。
//
// 背景: 完全版を購入した人には¥899の結果アップグレードでも特典ルーレットが出る
//   （2026-12-05から全員ルーレット）。結果アップグレードの表示は従来どおりとし、その購入率も完全版の群ごとに見る。
//
// - treasure（従来）: 宝箱を開けてクーポンを受け取る。
// - roulette: 特典ルーレットを回してクーポンを受け取る。全員が¥800 OFFの大当たりに止まると回す前に伝える。
//
// 群 = sha256(`${VERSION}:${ownerToken}`) の先頭バイトが奇数なら roulette、偶数なら treasure（半々）。
//   本人を特定できないとき・計算できないときは treasure。自己診断結果ページと友達診断ページで同じ人は同じ群。
// 計測: paywall_viewed（placement: "modal"）と paywall_plan_viewed（placement: "treasure"）の metadata に
//   実際に出した演出を treasure_reveal（treasure / roulette）として付ける。
// 判定: 宝箱を開けた人・ルーレットを回した人（step: chest_opened、page=me または tako）を owner_token で群に分け、
//   決済画面に進んだ率と完全版の購入率を人単位で比べる。
// やめるとき: NEXT_PUBLIC_FULL_ACCESS_REVEAL_TEST=off を設定して再デプロイする（ビルド時に値が埋め込まれる）。

export const FULL_ACCESS_REVEAL_TEST_VERSION = "ja_full_access_reveal_roulette_v1_20261205";

export type FullAccessReveal = "treasure" | "roulette";

export async function fullAccessRevealFor(ownerToken: string | null | undefined): Promise<FullAccessReveal> {
  if (!ownerToken || process.env.NEXT_PUBLIC_FULL_ACCESS_REVEAL_TEST === "off") return "treasure";
  try {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) return "treasure";
    const data = new TextEncoder().encode(`${FULL_ACCESS_REVEAL_TEST_VERSION}:${ownerToken}`);
    const digest = new Uint8Array(await subtle.digest("SHA-256", data));
    return digest[0] % 2 === 1 ? "roulette" : "treasure";
  } catch {
    return "treasure";
  }
}
