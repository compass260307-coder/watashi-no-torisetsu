// 日本語Webの完全版でクーポンを渡す演出。宝箱と特典ルーレットのA/Bは、
// 2026-12-05 19:49 JST から、2026-12-06の本人判断を本番に反映する時点まで。
// クーポンの額を比べるため、反映後は全員に特典ルーレットを出す。
// paywall_viewed と paywall_plan_viewed の treasure_reveal には実際に出した演出を記録する。
// 宝箱に戻すときは NEXT_PUBLIC_FULL_ACCESS_REVEAL_TEST=off を設定して再ビルド・再デプロイする。

export const FULL_ACCESS_REVEAL_TEST_VERSION = "ja_full_access_reveal_roulette_v1_20261205";

export type FullAccessReveal = "treasure" | "roulette";

export async function fullAccessRevealFor(ownerToken: string | null | undefined): Promise<FullAccessReveal> {
  void ownerToken;
  return process.env.NEXT_PUBLIC_FULL_ACCESS_REVEAL_TEST === "off" ? "treasure" : "roulette";
}
