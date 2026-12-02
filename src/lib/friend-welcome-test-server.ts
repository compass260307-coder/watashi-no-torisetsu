import "server-only";
import type { FriendWelcomeGroup } from "./friend-welcome-test";

// 2026-12-02 に出し分けを終了 (本人の判断): 全員 skip (ようこそ画面を出さず、開いたらすぐ質問)。
//   群の計算と環境変数 FRIEND_WELCOME_TEST はもう使わない。説明は friend-welcome-test.ts。
//   出し分けをしていた期間の群は sha256(`${FRIEND_WELCOME_TEST_VERSION}:${招待コード}`) の
//   先頭バイトが奇数なら skip、偶数なら show で再現できる。
//   呼び出し側はそのまま使えるよう、引数は残す。
export function friendWelcomeGroupFor(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  inviteCode: string | null | undefined,
): FriendWelcomeGroup {
  return "skip";
}
