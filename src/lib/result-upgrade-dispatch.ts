import "server-only";

import { after } from "next/server";

// 結果アップグレードの生成 (文章は 70 秒前後かかる) を、応答のあとで動かす (Vercel 用)。
// Vercel では応答後の処理が maxDuration (300 秒) まで続くので、after() でそのまま動かす。
// Cloudflare 向けビルドでは result-upgrade-dispatch.cloudflare.ts に差し替わる (next.config.ts)。
export async function dispatchResultUpgradeGeneration(
  userId: string,
  options: { force?: boolean } = {},
): Promise<void> {
  after(async () => {
    const { generateResultUpgradeForUser } = await import("@/lib/result-upgrade/generate");
    await generateResultUpgradeForUser(userId, { force: options.force });
  });
}
