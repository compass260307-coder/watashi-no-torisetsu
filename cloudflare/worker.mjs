// Cloudflare Workers の入口。OpenNext が生成した処理 (.open-next/worker.js) を包み、
// Vercel が基盤側でやっていた3つのことを補う。
//   1. ページ本体の保存期間: 事前生成したページには CDN 向けの s-maxage だけが付く。
//      Vercel は利用者へ返す前に「毎回確認する」指定へ置き換えるので、同じにそろえる。
//   2. 定期実行: vercel.json の crons と同じ時刻に、同じ入口を同じ認証で呼ぶ。
//      時刻は wrangler.jsonc の triggers.crons (UTC) と対で管理する。
//   3. www なしのアドレスからの転送: watashi-torisetsu.com に来たリクエストを、
//      パスとクエリを保ったまま www 付きへ 307 で送る (Vercel のドメイン設定と同じ動き)。
//   (ほかに、欠けた JS の応答と、処理待ちの列 (Queues) の消費側もここにある。)
//   4. HSTS: 「次回からも必ず HTTPS で開く」指示を、Vercel が返しているのと同じ値で返す。
//      静的ファイルは Worker を通らないので、同じ値を public/_headers にも書いてある。
//   5. 欠けた JS: 存在する静的ファイルは Worker を通らずに返るので、/_next/static/chunks/*.js が
//      ここまで来たら、そのファイルは無い。src/proxy.ts は Vercel 向けに同じアドレスへ HEAD で
//      確かめているが、Route の Worker から同じゾーンへの fetch は DNS の先 (Vercel) へ行ってしまう。
//      ここで直接、ページを更新するよう促す小さなスクリプトを返す (Vercel の応答と同じ中身)。
import handler from "../.open-next/worker.js";
import { MISSING_STATIC_ASSET_BOOTSTRAP, STATIC_ASSET_RECOVERY_HEADERS } from "../src/lib/static-asset-recovery.mjs";

export { BucketCachePurge, DOQueueHandler, DOShardedTagCache } from "../.open-next/worker.js";

const CRON_PATHS = {
  "0 * * * *": "/api/cron/purchase-conversions",
  "20 * * * *": "/api/cron/x-ads-spend",
  "50 19 * * *": "/api/cron/server-costs",
};

// 定期実行の呼び出しは Worker の中で完結し、外へは出ない。入口が URL を必要とするので
// 本番の正規ホストを使う。
const CRON_ORIGIN = "https://www.watashi-torisetsu.com";

const BROWSER_REVALIDATE = "public, max-age=0, must-revalidate";
const HSTS = "max-age=63072000";

const APEX_HOST = "watashi-torisetsu.com";
const CANONICAL_HOST = "www.watashi-torisetsu.com";

function redirectApexToCanonical(request) {
  const url = new URL(request.url);
  if (url.hostname !== APEX_HOST) return null;
  url.hostname = CANONICAL_HOST;
  url.protocol = "https:";
  return new Response(null, {
    status: 307,
    headers: { location: url.toString(), "strict-transport-security": HSTS },
  });
}

function missingChunkResponse(request) {
  if (request.method !== "GET") return null;
  const { pathname } = new URL(request.url);
  if (!pathname.startsWith("/_next/static/chunks/") || !pathname.endsWith(".js")) return null;
  const headers = new Headers(STATIC_ASSET_RECOVERY_HEADERS);
  headers.set("strict-transport-security", HSTS);
  return new Response(MISSING_STATIC_ASSET_BOOTSTRAP, { headers });
}

function needsBrowserCacheControl(response) {
  const cacheControl = response.headers.get("cache-control");
  return Boolean(cacheControl) && /s-maxage/i.test(cacheControl) && !/(^|[,\s])max-age=/i.test(cacheControl);
}

// 応答のヘッダーを整える。本文はそのまま流す。
function finalizeResponse(response) {
  // 101 (WebSocket への切り替え) は作り直せないので触らない。
  if (response.status === 101) return response;
  const patched = new Response(response.body, response);
  if (needsBrowserCacheControl(response)) patched.headers.set("cache-control", BROWSER_REVALIDATE);
  if (!patched.headers.has("strict-transport-security")) patched.headers.set("strict-transport-security", HSTS);
  return patched;
}

const worker = {
  async fetch(request, env, ctx) {
    const redirect = redirectApexToCanonical(request);
    if (redirect) return redirect;
    const missingChunk = missingChunkResponse(request);
    if (missingChunk) return missingChunk;
    return finalizeResponse(await handler.fetch(request, env, ctx));
  },

  async scheduled(controller, env, ctx) {
    const path = CRON_PATHS[controller.cron];
    if (!path) {
      throw new Error(`[cron] no route is mapped to the schedule "${controller.cron}"`);
    }
    if (!env.CRON_SECRET) {
      throw new Error(`[cron] CRON_SECRET is not configured; skipped ${path}`);
    }
    const response = await handler.fetch(
      new Request(`${CRON_ORIGIN}${path}`, {
        headers: { authorization: `Bearer ${env.CRON_SECRET}` },
      }),
      env,
      ctx,
    );
    const detail = (await response.text()).slice(0, 500);
    if (!response.ok) {
      // 例外にしておくと、Cloudflare の Cron Events に失敗として残る。
      throw new Error(`[cron] ${path} responded ${response.status}: ${detail}`);
    }
    console.log(`[cron] ${path} responded ${response.status}`);
  },

  // 処理待ちの列 (Cloudflare Queues) の消費側。結果アップグレードの生成 (文章は 70 秒前後) を、
  // 応答後の 30 秒の枠ではなく、消費側の枠 (最長 15 分) で最後まで動かす。
  // 送る側は src/lib/result-upgrade-dispatch.cloudflare.ts。1 通ずつ処理する (wrangler.jsonc)。
  async queue(batch, env, ctx) {
    if (!env.CRON_SECRET) throw new Error("[queue] CRON_SECRET is not configured");
    for (const message of batch.messages) {
      const userId = message.body?.userId;
      if (typeof userId !== "string") {
        message.ack();
        continue;
      }
      try {
        const response = await handler.fetch(
          new Request(`${CRON_ORIGIN}/api/internal/result-upgrade/run`, {
            method: "POST",
            headers: {
              authorization: `Bearer ${env.CRON_SECRET}`,
              "content-type": "application/json",
            },
            body: JSON.stringify({ userId, force: message.body?.force === true }),
          }),
          env,
          ctx,
        );
        const detail = (await response.text()).slice(0, 300);
        if (response.ok) {
          console.log(`[queue] result-upgrade run ${response.status} ${detail}`);
          message.ack();
        } else {
          console.error(`[queue] result-upgrade run ${response.status} ${detail}`);
          message.retry({ delaySeconds: 60 });
        }
      } catch (error) {
        console.error("[queue] result-upgrade run threw", error instanceof Error ? error.message : error);
        message.retry({ delaySeconds: 60 });
      }
    }
  },
};

export default worker;
