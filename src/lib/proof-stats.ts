// 実績数の実数スナップショット（計測結果を手動更新）。
// 「◯人以上」表記の前提なので値が古くても嘘にはならないが、定期的に最新値へ更新する。
// 更新はこの定数を書き換えるだけでよい (使用箇所へ自動反映される)。
// 使用箇所: ProofFacesBand (/unmei・/tako待機ページの実績バンド) /
//           FullAccessPromoCard (課金カードの信頼行)。

/**
 * 日本語の無料診断の累計完了数（2026-12-04 16:10 JST 時点、本人の指示で更新）。
 * 数え方: users の diagnosis_completed_at が入っている行（今ある診断済みの結果）のうち、
 * acquisition_locale が ko / en / id でないもの。「114万人の中のあなた」（lib/bigdata-report-stats.json の
 * populationLabel）と同じ数から出しているので、更新するときは両方そろえる。
 */
export const DIAGNOSIS_COUNT_SNAPSHOT = "1,140,875";
