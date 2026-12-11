// 実績数の実数スナップショット（計測結果を手動更新）。
// 「◯人以上」表記の前提なので値が古くても嘘にはならないが、定期的に最新値へ更新する。
// 更新はこの定数を書き換えるだけでよい (使用箇所へ自動反映される)。
// 使用箇所: ProofFacesBand (/unmei・/tako待機ページの実績バンド) /
//           FullAccessPromoCard (課金カードの信頼行) /
//           ResultUpgradeChat (結果アップグレードの値札の下の購入人数)。

/**
 * 日本語の無料診断の累計完了数（2026-12-09 14:22 JST 時点、本人の指示で更新。それまでは 2026-12-04 16:10 時点の 1,140,875）。
 * 数え方: users の diagnosis_completed_at が入っている行（今ある診断済みの結果）のうち、
 * acquisition_locale が ko / en / id でないもの。特典「116万人中のあなたの性格傾向」（lib/bigdata-report-stats.json の
 * populationLabel）と同じ数から出しているので、更新するときは両方そろえる。
 */
export const DIAGNOSIS_COUNT_SNAPSHOT = "1,162,806";

/**
 * 結果アップグレード（premium_bundle）を買った人の累計（2026-12-11 01:25 JST までの最後の購入時点、本人の指示で表示）。
 * 数え方: payment_history の status が completed / refunded、stripe_session_id が cs_test_ でない、
 * metadata.product が premium_bundle の行の user_id の数（日本円・韓国ウォンの両方、入口を問わない）。
 */
export const RESULT_UPGRADE_BUYER_COUNT_SNAPSHOT = "466";
