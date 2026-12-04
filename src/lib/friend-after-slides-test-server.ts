import "server-only";
import type { FriendAfterSlidesGroup } from "./friend-after-slides-test";

// 出し分けをしていた間 (2026-12-03〜12-04) は、sha256(`${VERSION}:${招待コード}`) の先頭バイトが奇数なら slides、
// 偶数なら classic だった。集計し直すときは、この式で群を再現し、終了の本番反映までに絞る。
// 2026-12-04 に終了 (本人の判断): slides の群は、答え終えたあとに自分も診断を始める割合が classic より高かったので、
//   全員を slides にする。招待コードが無いとき・止めたとき (FRIEND_AFTER_SLIDES_TEST=off) は従来どおり classic。
//   計測の after_test / after_group は付け続けるので、終了後の記録は全員 after_group=slides になる。説明は friend-after-slides-test.ts。
export function friendAfterSlidesGroupFor(
  inviteCode: string | null | undefined,
): FriendAfterSlidesGroup {
  if (!inviteCode || process.env.FRIEND_AFTER_SLIDES_TEST === "off") return "classic";
  return "slides";
}
