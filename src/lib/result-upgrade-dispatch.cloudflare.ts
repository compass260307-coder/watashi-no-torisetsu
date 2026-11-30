import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { after } from "next/server";

// 結果アップグレードの生成を、Cloudflare Queues に預ける (Cloudflare Workers 用)。
// result-upgrade-dispatch.ts の Cloudflare 版。
//
// Workers では応答後の処理 (after / waitUntil) が 30 秒で打ち切られ、70 秒前後かかる文章の生成が
// 終わらない。列 (result-upgrade-generate) に入れると、消費側 (cloudflare/worker.mjs の queue) が
// 最長 15 分の枠で /api/internal/result-upgrade/run を呼び、生成を最後まで動かす。
// 列が使えないときだけ、これまでどおり after() で動かす。
interface ResultUpgradeQueue {
  send(message: { userId: string; force: boolean }): Promise<void>;
}

export async function dispatchResultUpgradeGeneration(
  userId: string,
  options: { force?: boolean } = {},
): Promise<void> {
  const queue = (getCloudflareContext().env as unknown as {
    RESULT_UPGRADE_QUEUE?: ResultUpgradeQueue;
  }).RESULT_UPGRADE_QUEUE;
  if (queue) {
    try {
      await queue.send({ userId, force: options.force === true });
      return;
    } catch (error) {
      console.error("[result-upgrade] queue send failed; running inline", {
        message: error instanceof Error ? error.message.slice(0, 200) : "unknown",
      });
    }
  }
  after(async () => {
    const { generateResultUpgradeForUser } = await import("@/lib/result-upgrade/generate");
    await generateResultUpgradeForUser(userId, { force: options.force });
  });
}
