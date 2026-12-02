import "server-only";
import { createHash } from "node:crypto";
import {
  FRIEND_AFTER_SLIDES_TEST_VERSION,
  type FriendAfterSlidesGroup,
} from "./friend-after-slides-test";

// 群 = sha256(`${VERSION}:${招待コード}`) の先頭バイトが奇数なら slides、偶数なら classic。
// 招待コードが無いとき・止めたときは classic (従来どおり)。説明は friend-after-slides-test.ts。
export function friendAfterSlidesGroupFor(
  inviteCode: string | null | undefined,
): FriendAfterSlidesGroup {
  if (!inviteCode || process.env.FRIEND_AFTER_SLIDES_TEST === "off") return "classic";
  const digest = createHash("sha256")
    .update(`${FRIEND_AFTER_SLIDES_TEST_VERSION}:${inviteCode}`)
    .digest();
  return digest[0] % 2 === 1 ? "slides" : "classic";
}
