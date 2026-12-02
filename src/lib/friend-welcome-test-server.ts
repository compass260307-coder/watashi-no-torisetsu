import "server-only";
import { createHash } from "node:crypto";
import {
  FRIEND_WELCOME_TEST_VERSION,
  type FriendWelcomeGroup,
} from "./friend-welcome-test";

// 群 = sha256(`${VERSION}:${招待コード}`) の先頭バイトが奇数なら skip、偶数なら show。
// 招待コードが無いとき・止めたときは show（従来どおり）。説明は friend-welcome-test.ts。
export function friendWelcomeGroupFor(
  inviteCode: string | null | undefined,
): FriendWelcomeGroup {
  if (!inviteCode || process.env.FRIEND_WELCOME_TEST === "off") return "show";
  const digest = createHash("sha256")
    .update(`${FRIEND_WELCOME_TEST_VERSION}:${inviteCode}`)
    .digest();
  return digest[0] % 2 === 1 ? "skip" : "show";
}
