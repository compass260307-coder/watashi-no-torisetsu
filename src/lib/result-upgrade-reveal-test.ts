import "server-only";
import { createHash } from "node:crypto";
import type { ResultUpgradeRevealStyle } from "@/components/result-upgrade/ResultUpgradeChat";

// 結果アップグレード（日本語Web・¥899）の7問のあと、クーポンを渡す見せ方の出し分け（A/B の再テスト。2026-12-09〜）。
//
// 背景: v1（ja_result_upgrade_reveal_roulette_v1_20261203、docs/ENDED_AB_TESTS.md）のあと 2026-12-05 から全員を
//   特典ルーレットにしたが、その後に ¥699 で完全版を買った人のアップセル率は 7.4%（95人中7人）で、
//   基準 12.1%（297人中36人）より低かった（偶然の範囲）。完全版のクーポンもルーレットになり、
//   ルーレットを2回見る「またか」の可能性があるため、本人の判断で宝箱と半々に戻して比べ直す。
//
// - treasure: 全画面の宝箱を開けて ¥499 OFF のクーポンを受け取る。
// - roulette: 同じ全画面の場面で特典ルーレットを回し、全員が大当たり（¥499 OFF）に止まる（回す前に明示する）。
//   当たったあとの値札（¥1,398 → ¥899）・特典・購入ボタンは宝箱と同じ。商品・価格・決済は両群で同じ。
//
// 対象: 日本語Webの結果アップグレードの会話（結果ページ・運命の設計図・タロットの入口）。LINE・韓国語は対象外。
// 群: sha256(`${VERSION}:${ユーザーID}`) の先頭バイトが奇数なら roulette、偶数なら treasure。
// 計測: 新しいイベント名・metadata は足さない。集計ではこの式で群を再現し、¥899 の購入を人単位で比べる。
// 止める: RESULT_UPGRADE_REVEAL_TEST=off で全員 roulette（2026-12-05〜12-09 の状態）に戻る。ユーザーIDが無いときも roulette。
export const RESULT_UPGRADE_REVEAL_TEST_VERSION = "ja_result_upgrade_reveal_roulette_v2_20261209";

export function resultUpgradeRevealArm(userId: string | null | undefined): ResultUpgradeRevealStyle {
  if (!userId || process.env.RESULT_UPGRADE_REVEAL_TEST === "off") return "roulette";
  const firstByte = createHash("sha256").update(`${RESULT_UPGRADE_REVEAL_TEST_VERSION}:${userId}`).digest()[0];
  return firstByte % 2 === 1 ? "roulette" : "treasure";
}
