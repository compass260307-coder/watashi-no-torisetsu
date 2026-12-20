import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { promisify } from "node:util";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { unstable_readConfig } from "wrangler";
import { offline, origin, outboundGuard } from "./cf-isolation.mjs";

const { compatibility_date, compatibility_flags } = unstable_readConfig({ config: "wrangler.jsonc" });
const guard = outboundGuard();
const bundle = readFileSync("qa-worker/worker.js", "utf8");
assert.ok(bundle.includes(offline.NEXT_PUBLIC_SUPABASE_URL), "Missing isolated database URL");
const mf = new Miniflare(convertV4MiniflareOptions({
  host: "127.0.0.1", port: 3447,
  compatibilityDate: compatibility_date, compatibilityFlags: compatibility_flags,
  modules: [
    { type: "ESModule", path: "entry.mjs", contents: `
      import worker from "./worker.js";
      export default {
        fetch(request, env, ctx) {
          const url = new URL(request.url);
          if (url.origin !== "${origin}" || request.method !== "GET") return new Response(null, {status: 403});
          if (url.pathname === "/__qa_isolation") return fetch("https://isolation-check.invalid/");
          return worker.fetch(request, env, ctx);
        }
      };` },
    { type: "ESModule", path: "worker.js", contents: bundle },
  ],
  assets: { directory: ".open-next/assets", binding: "ASSETS", routerConfig: { has_user_worker: true } },
  bindings: offline,
  images: { binding: "IMAGES" },
  outboundService: guard.outboundService,
}));
try {
  assert.equal((await mf.ready).origin, origin);
  const probe = await fetch(origin + "/__qa_isolation", { redirect: "error" });
  assert.equal(probe.status, 403);
  assert.equal(await probe.text(), "isolated");
  assert.equal(guard.counts.probes, 1);
  for (const script of ["verify-en-pages", "verify-i18n-browser"]) {
    const { stdout } = await promisify(execFile)(process.execPath, ["scripts/" + script + ".mjs"], { timeout: 240000 });
    process.stdout.write(stdout);
    assert.equal(guard.counts.blocked, 0, "Unexpected Worker network attempts");
  }
  assert.ok(guard.counts.fixtures > 0, "Japanese invitation lookup was not exercised");
} finally {
  console.log("Worker isolation", guard.counts);
  await mf.dispose();
}
