// LINE の入口 (/api/line/liff-route) の守りの確かめ。
// 送信元の確認・本文の大きさ・トークンの形・接続元ごとの回数制限を、LINE へ問い合わせる前に行う
// (同じ画面から呼ばれる /api/line/link と同じ順番)。正しい要求はこれまでどおり通る。
// 外部サービスは使わない (LINE への問い合わせは差し替え)。Run: node scripts/line-liff-route-guard-test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";
const require = createRequire(import.meta.url);
const root = resolve(import.meta.dirname, "..");

function loader(stubs = {}) {
  const cache = new Map();
  function load(file) {
    file = resolve(root, file);
    if (cache.has(file)) return cache.get(file).exports;
    const cjsModule = { exports: {} };
    cache.set(file, cjsModule);
    const code = ts.transpileModule(readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    }).outputText;
    const localRequire = (name) => {
      if (name in stubs) return stubs[name];
      if (name === "server-only") return {};
      if (name.startsWith("@/")) return load(`src/${name.slice(2)}.ts`);
      if (name.startsWith(".")) return load(resolve(dirname(file), name + ".ts"));
      return require(name);
    };
    new Function("require", "module", "exports", code)(localRequire, cjsModule, cjsModule.exports);
    return cjsModule.exports;
  }
  return load;
}

process.env.LINE_LOGIN_CHANNEL_ID = "test-channel";
const SITE = "https://www.watashi-torisetsu.com";
const state = { lineCalls: 0, ipAllowed: true, scopes: [] };
globalThis.fetch = async (url) => {
  state.lineCalls += 1;
  const body = String(url).includes("/oauth2/v2.1/verify")
    ? { client_id: "test-channel", expires_in: 3600 }
    : { userId: "U-test-user" };
  return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
};
const stubs = {
  "@/lib/supabase-server": { supabaseAdmin: { from() { throw new Error("unexpected database access"); } } },
  "@/lib/line-plus": {},
  "@/lib/line-result-upgrade": {},
  "@/lib/site-url": { resolveSiteUrl: () => SITE },
};
const security = loader(stubs)("src/lib/api-security.ts");
stubs["@/lib/api-security"] = {
  ...security,
  consumeRateLimit: async (_request, options) => {
    state.scopes.push(options.scope);
    const allowed = options.identifier ? true : state.ipAllowed;
    return { allowed, remaining: null, retryAfterSeconds: allowed ? null : 60, enforced: true };
  },
};
const { POST } = loader(stubs)("src/app/api/line/liff-route/route.ts");
const { NextRequest } = require("next/server");
const TOKEN = "t".repeat(180);
async function call(body, { origin = SITE, raw } = {}) {
  state.lineCalls = 0;
  state.scopes = [];
  const response = await POST(new NextRequest(`${SITE}/api/line/liff-route`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(origin ? { origin } : {}) },
    body: raw ?? JSON.stringify(body),
  }));
  return { status: response.status, body: await response.json().catch(() => ({})), lineCalls: state.lineCalls, scopes: [...state.scopes] };
}

// 正しい要求: これまでどおり LINE に 2 回問い合わせて、行き先を返す。
const ok = await call({ dest: "menu", accessToken: TOKEN });
assert.equal(ok.status, 200);
assert.equal(ok.body.url, `${SITE}/line/menu`);
assert.equal(ok.lineCalls, 2);
// LINE のアプリ内から開いたときの送信元も通る。
assert.equal((await call({ dest: "menu", accessToken: TOKEN }, { origin: "https://liff.line.me" })).status, 200);

// ここから下は、LINE へ問い合わせる前に断る。
for (const origin of [null, "https://evil.example"]) {
  const result = await call({ dest: "menu", accessToken: TOKEN }, { origin });
  assert.equal(result.status, 403, `origin ${origin} must be refused`);
  assert.equal(result.lineCalls, 0);
}
const huge = await call(null, { raw: JSON.stringify({ dest: "menu", accessToken: "t".repeat(20000) }) });
assert.equal(huge.status, 413);
assert.equal(huge.lineCalls, 0);
for (const accessToken of [undefined, "", 12345, { token: TOKEN }, "t".repeat(5000)]) {
  const result = await call({ dest: "menu", accessToken });
  assert.equal(result.status, 400, `accessToken ${JSON.stringify(accessToken)?.slice(0, 20)} must be refused`);
  assert.equal(result.lineCalls, 0);
}
state.ipAllowed = false;
const limited = await call({ dest: "menu", accessToken: TOKEN });
assert.equal(limited.status, 429);
assert.equal(limited.body.error, "rate_limited");
assert.equal(limited.lineCalls, 0, "a rate-limited caller must not reach LINE");
console.log("PASS: /api/line/liff-route checks origin, body size, token shape and a per-IP limit before asking LINE; valid requests still pass");
