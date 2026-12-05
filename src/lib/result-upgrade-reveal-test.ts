import "server-only";
import type { ResultUpgradeRevealStyle } from "@/components/result-upgrade/ResultUpgradeChat";

// 結果アップグレード（日本語Web・¥899）の7問のあと、クーポンを渡す見せ方の出し分け（A/B。2026-12-04 0:53 JST〜12-05。終了し、全員 roulette）。
//
// 背景: 完全版を買った人は、¥699 の購入でも同じ宝箱を開けている。同じ演出が2回続くと「またか」となるので、
//   本人の案で、宝箱の代わりに「特典ルーレット」を試した。
//
// - treasure（従来）: 全画面の宝箱を開けて ¥499 OFF のクーポンを受け取る。
// - roulette: 同じ全画面の場面で特典ルーレットを回す。盤は大当たり（¥499 OFF）・OFFなし・¥150 OFF の8区画だが、
//   完全版を購入した人は全員が大当たりに止まり、盤の下の注釈で回す前からそれを明示する（抽選に見せない）。
//   当たったあとの値札（¥1,398 → ¥899）・特典・購入ボタンは宝箱と同じ。商品・価格・決済は両群で同じ。
//
// 対象: 日本語Webの結果アップグレードの会話（結果ページ・運命の設計図・タロットの入口）。LINE・韓国語は対象外。
// 出し分けをしていた間は、sha256(`${VERSION}:${ユーザーID}`) の先頭バイトが奇数なら roulette、偶数なら treasure だった。
//   集計し直すときは、この式で群を再現し、終了の本番反映までに絞る。
// 計測: 新しいイベント名・metadata は足していない。群はユーザーIDから計算し直す。
// 終了（2026-12-05、本人の判断）: 反映後に完全版を買った人のうち ¥899 を買った人が roulette 5/21・treasure 1/22
//   （12/5 17:12 JST 時点、差は偶然の範囲を出きっていない）で roulette が高かったので、全員を roulette にする。
//   ユーザーIDが無いとき・止めたとき（RESULT_UPGRADE_REVEAL_TEST=off）は従来どおり treasure。
export const RESULT_UPGRADE_REVEAL_TEST_VERSION = "ja_result_upgrade_reveal_roulette_v1_20261203";

export function resultUpgradeRevealArm(userId: string | null | undefined): ResultUpgradeRevealStyle {
  if (!userId || process.env.RESULT_UPGRADE_REVEAL_TEST === "off") return "treasure";
  return "roulette";
}
