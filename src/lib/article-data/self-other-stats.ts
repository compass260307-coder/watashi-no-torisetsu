// 自動生成ファイル。~/claude-shared/jobs/personality-analysis/article_pr.py が毎週書き換える。手で直さない。
// 日本語版の自己診断と友達診断の集計（集計値のみ。件数は千件単位に丸めている）。
export const SELF_OTHER_STATS = {
  asOf: "2026-12-07",
  periodStart: "2026-05-31",
  revisionDate: "2026-11-17",
  pairs: 114000,
  traits: {
    E: { r: 0.43, gap: 1.6 },
    A: { r: 0.38, gap: -0.2 },
    O: { r: 0.3, gap: -0.27 },
    C: { r: 0.42, gap: 0.78 },
    N: { r: 0.37, gap: -0.31 },
  },
  facets: {
    E_assertiveness: { r: 0.44, gap: 0.89 },
    E_warmth: { r: 0.15, gap: 2.31 },
    O_imagination: { r: 0.21, gap: -1.14 },
  },
  byVersion: {
    current: { E: 1.6, A: 0.72, O: 0.51, C: 0.53, N: -0.03 },
    previous: { E: 1.6, A: -0.42, O: -0.45, C: 0.84, N: -0.38 },
  },
} as const;
