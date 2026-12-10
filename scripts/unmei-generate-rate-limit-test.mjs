// 鑑定の AI 生成 (/api/unmei/generate) の回数制限の確かめ。
// 購入済みの人でも、生成を始められる要求は 1 人あたりの上限まで。上限を超えたら 429 を返し、
// AI を呼ばない。すでに鑑定がある・生成中の要求は、上限の枠を使わない。
// 外部サービスは使わない。Run: node scripts/unmei-generate-rate-limit-test.mjs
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

const { NextResponse } = require("next/server");
const state = { reading: null, started: 0, consumed: [] };
const limits = new Map(); // scope → これまでに使った回数
const db = {
  from(table) {
    const query = {
      select() { return this; },
      eq() { return this; },
      async maybeSingle() {
        if (table === "users") return { data: { preferred_locale: "ja" }, error: null };
        assert.equal(table, "natal_readings");
        return { data: state.reading, error: null };
      },
    };
    return query;
  },
};
const stubs = {
  // 鑑定の本文の検査 (章の題・言語) はここでは見ない。完成済みの鑑定として扱う。
  "@/lib/unmei/reading-validation.mjs": { isReadingLocaleValid: () => true },
  // after() に渡された生成の本体は実行しない (AI を呼ばない)。呼ばれた回数だけ数える。
  "next/server": { NextResponse, after: () => { state.started += 1; } },
  "@/lib/supabase-server": { supabaseAdmin: db },
  "@/lib/session": { getSession: async () => ({ id: "user-1", owner_token: "owner-token-1" }) },
  "@/lib/origin-check": { checkOrigin: () => ({ ok: true }) },
  "@/lib/entitlements": { hasUnmeiAccess: async () => true },
  "@/lib/unmei/prompt-inputs": { resolveUnmeiPromptInputs: async () => ({}) },
  "@/lib/api-security": {
    consumeRateLimit: async (_request, options) => {
      assert.equal(options.identifier, "user-1", "the limit is per user, not per IP");
      state.consumed.push(options.scope);
      const used = (limits.get(options.scope) ?? 0) + 1;
      limits.set(options.scope, used);
      return used <= options.limit
        ? { allowed: true, remaining: options.limit - used, retryAfterSeconds: null, enforced: true }
        : { allowed: false, remaining: 0, retryAfterSeconds: 120, enforced: true };
    },
  },
};
const { POST } = loader(stubs)("src/app/api/unmei/generate/route.ts");
const kick = (body = {}) => POST(new Request("http://localhost/api/unmei/generate", {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
}));

// 鑑定がまだ無い: 生成を始める。1 時間の上限 (6 回) までは通る。
for (let i = 1; i <= 6; i++) {
  const response = await kick({ locale: i % 2 ? "ja" : "ko" });
  assert.equal(response.status, 200, `kick ${i} is within the limit`);
  assert.equal((await response.json()).state, "pending");
}
assert.equal(state.started, 6);

// 7 回目: 429。生成は始めない。
const limited = await kick({ locale: "en" });
assert.equal(limited.status, 429);
assert.equal(limited.headers.get("Retry-After"), "120");
assert.equal((await limited.json()).code, "rate_limited");
assert.equal(state.started, 6, "a rate-limited request must not start generation");

// すでに鑑定がある (同じ言語): 上限の枠を使わず、そのまま ready を返す。
state.consumed.length = 0;
state.reading = { model: "claude", generated_at: new Date().toISOString(), reading: { locale: "ja", sections: [{ title: "t", body: "b" }] } };
const ready = await kick({ locale: "ja" });
assert.equal(ready.status, 200);
assert.equal((await ready.json()).state, "ready");
assert.deepEqual(state.consumed, [], "a finished reading must not consume the allowance");

// 生成中: 画面の再読み込みで何度呼ばれても、上限の枠を使わない (進行中の生成は止めない)。
state.consumed.length = 0;
state.reading = { model: "generating", generated_at: new Date().toISOString(), reading: { status: "generating" } };
for (let i = 0; i < 10; i++) {
  const response = await kick({ locale: "ja" });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).state, "pending");
}
assert.deepEqual(state.consumed, [], "re-kicks while generating must not consume the allowance");
console.log("PASS: generation starts are limited per user (429 beyond the limit); ready and in-progress requests are not counted");
