import "server-only";

// 自己診断結果ページの「114万人の中のあなた」の見せ方の出し分け（A/B。2026-12-06〜）。
//
// 背景: 完全版の購入前にも冒頭を読めるようにすると、続きへの関心や購入率が変わるかを確かめる。
// - hide（従来）: 章を出さない。
// - show: 冒頭を出し、続きは鍵のカードで案内する。
// 群 = sha256(`${VERSION}:${ownerToken}`) の先頭バイトが奇数なら show、偶数なら hide（半々）。
//   owner_token がないとき・計算できないときは hide。
// 対象: 日本語・本人の結果ページ・完全版を買っていない人。
// 計測: 新しいイベント名・metadata は足さず、owner_token から群を計算し直す。
//   bigdata_lock_card から宝箱を開けた人と、自己診断側の full_access 購入率を群ごとに人単位で見る。
// 止め方: 環境変数 BIGDATA_LOCK_TEST=off で全員 hide。
export const BIGDATA_LOCK_TEST_VERSION = "ja_bigdata_lock_v1_20261206";

export async function bigDataLockArm(ownerToken: string | null | undefined): Promise<"show" | "hide"> {
  if (!ownerToken || process.env.BIGDATA_LOCK_TEST === "off") return "hide";
  try {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) return "hide";
    const data = new TextEncoder().encode(`${BIGDATA_LOCK_TEST_VERSION}:${ownerToken}`);
    const digest = new Uint8Array(await subtle.digest("SHA-256", data));
    return digest[0] % 2 === 1 ? "show" : "hide";
  } catch {
    return "hide";
  }
}
