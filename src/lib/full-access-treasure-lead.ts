// 完全版の宝箱の最初の場面の見出し（2行）。宝箱の演出（FullAccessTreasure）とページ末尾の宝箱の小窓（FullAccessChestCard）で同じものを使う。
// 友達診断ページ（surface: "tako"）では、友達診断を使ってくれた本人への言葉にする（2026-12-02 本人の指示）。
export const FULL_ACCESS_TREASURE_LEAD = {
  self: ["診断してくれた", "あなたへのプレゼント"],
  tako: ["友達診断してくれた", "あなたへのプレゼント"],
} as const satisfies Record<"self" | "tako", readonly [string, string]>;

export function fullAccessTreasureLead(surface: "self" | "tako" | undefined): readonly [string, string] {
  return surface === "tako" ? FULL_ACCESS_TREASURE_LEAD.tako : FULL_ACCESS_TREASURE_LEAD.self;
}
