import "server-only";

// 自己診断結果ページのヘッダーにある友達診断ボタンの出し分け（A/B。2026-12-06〜）。
//
// 背景: 友達の回答が0人の人が友達診断ページへ行っても、見えるのは招待だけ。その場で招待カードを開いたほうが1手早い。
// - link（従来）: 本人の友達診断ページへ移動する。
// - invite: その場で招待カードを開く。
// 群 = sha256(`${VERSION}:${ownerToken}`) の先頭バイトが奇数なら invite、偶数なら link（半々）。
//   owner_token がないとき・計算できないときは link。
// 対象: 日本語・本人の結果ページ・招待コードあり・友達の回答が0人。
// 計測: 新しいイベント名は足さず、招待カードの tako_invite_ui_shown / friend_invite_clicked に
//   me_sticky_header を付ける。owner_token から群を計算し直し、24時間以内に友達の回答が1人以上届いた割合と
//   自己診断側の full_access 購入率を群ごとに人単位で比べる。
// 止め方: 環境変数 HEADER_FRIEND_INVITE_TEST=off で全員 link。
export const HEADER_FRIEND_INVITE_TEST_VERSION = "ja_header_friend_invite_v1_20261206";

export async function headerFriendInviteArm(ownerToken: string | null | undefined): Promise<"invite" | "link"> {
  if (!ownerToken || process.env.HEADER_FRIEND_INVITE_TEST === "off") return "link";
  try {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) return "link";
    const data = new TextEncoder().encode(`${HEADER_FRIEND_INVITE_TEST_VERSION}:${ownerToken}`);
    const digest = new Uint8Array(await subtle.digest("SHA-256", data));
    return digest[0] % 2 === 1 ? "invite" : "link";
  } catch {
    return "link";
  }
}
