import "server-only";

// 自己診断結果ページの「114万人の中のあなた」の見せ方の出し分け（A/B。2026-12-06 19:17 JST〜2026-12-07、終了・全員 show）。
//
// 背景: 完全版の購入前にも冒頭を読めるようにすると、続きへの関心や購入率が変わるかを確かめる。
// - hide（従来）: 章を出さない。
// - show: 冒頭を出し、続きは鍵のカードで案内する。
// 対象: 日本語・本人の結果ページ・完全版を買っていない人。
// 出し分けをしていた間は、sha256(`${VERSION}:${ownerToken}`) の先頭バイトが奇数なら show、偶数なら hide だった
//   （owner_token がないとき・計算できないときは hide）。止め方は環境変数 BIGDATA_LOCK_TEST=off（全員 hide）。終了後は使わない。
// 2026-12-07 に終了（本人の判断）: 2026-12-06 19:17〜12-07 21:58 JST に診断した人で、自己診断側の完全版の購入率が
//   show 0.60%（16 ÷ 2,648人）、hide 0.31%（8 ÷ 2,591人）。p=0.11 で偶然の範囲だが show が上向きなので、全員を show にする。
//   集計し直すときは、上の説明の sha256 で群を再現し、終了の本番反映までに絞る。
//   呼び出し側（本人ごとに見せ方を求める作り）はそのまま使えるよう、引数は残す。
export const BIGDATA_LOCK_TEST_VERSION = "ja_bigdata_lock_v1_20261206";

export async function bigDataLockArm(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  ownerToken: string | null | undefined,
): Promise<"show" | "hide"> {
  return "show";
}
