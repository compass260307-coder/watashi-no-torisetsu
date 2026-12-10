import "server-only";
import type { ResultUpgradeRevealStyle } from "@/components/result-upgrade/ResultUpgradeChat";

// 結果アップグレード（日本語Web・¥899）の7問のあと、クーポンを渡す見せ方。
//
// 2026-12-10 の本人判断で、宝箱と特典ルーレットの半々の再テスト（v2）を終え、全員を宝箱にした。
// - treasure: 全画面の宝箱を開けて ¥499 OFF のクーポンを受け取る（今の全員）。
// - roulette: 同じ場面で特典ルーレットを回し、全員が大当たり（¥499 OFF）に止まる。画面は残しているが、今は誰にも出さない。
//
// 終えたテストの再集計用（docs/ENDED_AB_TESTS.md）:
//   版 ja_result_upgrade_reveal_roulette_v2_20261209。群は sha256(`${版}:${ユーザーID}`) の先頭バイトが奇数なら roulette、偶数なら treasure。
//   期間は 2026-12-09 12:37 JST から全員宝箱の本番反映まで。
//
// 呼び出し側（結果ページ・運命の設計図・タロット）が同じ関数を使えるよう、引数は残している。
export function resultUpgradeRevealArm(userId: string | null | undefined): ResultUpgradeRevealStyle {
  void userId;
  return "treasure";
}
