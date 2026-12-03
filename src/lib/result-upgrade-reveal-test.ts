import "server-only";
import { createHash } from "node:crypto";
import type { ResultUpgradeRevealStyle } from "@/components/result-upgrade/ResultUpgradeChat";

// 結果アップグレード（日本語Web・¥899）の7問のあと、クーポンを渡す見せ方の出し分け（A/B。2026-12-03〜）。
//
// 背景: 完全版を買った人は、¥699 の購入でも同じ宝箱を開けている。同じ演出が2回続くと「またか」となるので、
//   本人の案で、宝箱の代わりに「特典ルーレット」を試す。
//
// - treasure（従来）: 全画面の宝箱を開けて ¥499 OFF のクーポンを受け取る。
// - roulette: 同じ全画面の場面で特典ルーレットを回す。盤は大当たり（¥499 OFF）・OFFなし・¥150 OFF の8区画だが、
//   完全版を購入した人は全員が大当たりに止まり、盤の下の注釈で回す前からそれを明示する（抽選に見せない）。
//   当たったあとの値札（¥1,398 → ¥899）・特典・購入ボタンは宝箱と同じ。商品・価格・決済は両群で同じ。
//
// 対象: 日本語Webの結果アップグレードの会話（結果ページ・運命の設計図・タロットの入口）。LINE・韓国語は対象外。
// 群 = sha256(`${VERSION}:${ユーザーID}`) の先頭バイトが奇数なら roulette、偶数なら treasure。同じ人はどの入口からでも同じ見せ方。
//   ほかの出し分けとは別の文字列で分けるので、互いに独立に半々になる。
// 計測: 新しいイベント名・metadata は足さない。群はユーザーIDから計算し直す。
//   判定は、反映後に完全版（¥699）を買った人を群に分け、7問の1問目→答え終え→¥899の決済画面→¥899の購入を人単位で比べる
//   （アップセル率は「¥699 購入者のうち ¥899 を買った人」）。
// 止め方: 環境変数 RESULT_UPGRADE_REVEAL_TEST=off で全員 treasure。
export const RESULT_UPGRADE_REVEAL_TEST_VERSION = "ja_result_upgrade_reveal_roulette_v1_20261203";

export function resultUpgradeRevealArm(userId: string | null | undefined): ResultUpgradeRevealStyle {
  if (!userId || process.env.RESULT_UPGRADE_REVEAL_TEST === "off") return "treasure";
  const digest = createHash("sha256").update(`${RESULT_UPGRADE_REVEAL_TEST_VERSION}:${userId}`).digest();
  return digest[0] % 2 === 1 ? "roulette" : "treasure";
}
