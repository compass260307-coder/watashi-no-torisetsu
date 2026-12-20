// 友達診断の入口 (/api/friend-info) の確かめ。
// 「招待コードが存在しない」(404 → 画面は「この招待リンクは無効です」) と、
// 「読み取りに失敗した」(一時的な不調 → 画面は回答を続けられる) を区別して返す。
// 以前はどちらも 404 で、正しいリンクでも「無効」と表示されることがあった。
// 外部サービスは使わない。Run: node scripts/friend-info-lookup-failure-test.mjs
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
      if (name.endsWith(".json")) return require(resolve(dirname(file), name));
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

// Supabase の読み取りの代わり。0 行のとき single() はエラー、maybeSingle() は data: null を返す
// (本物と同じ)。lookup.failure があれば、どちらも読み取りの失敗を返す。
const lookup = { rows: [], failure: null };
const db = {
  from(table) {
    assert.equal(table, "users");
    let code;
    const found = () => lookup.rows.find((row) => row.invite_code === code) ?? null;
    return {
      select() { return this; },
      eq(column, value) { assert.equal(column, "invite_code"); code = value; return this; },
      async single() {
        if (lookup.failure) return { data: null, error: lookup.failure };
        const row = found();
        return row ? { data: row, error: null } : { data: null, error: { code: "PGRST116", message: "0 rows" } };
      },
      async maybeSingle() {
        if (lookup.failure) return { data: null, error: lookup.failure };
        return { data: found(), error: null };
      },
    };
  },
};
const { GET } = loader({ "@/lib/supabase-server": { supabaseAdmin: db } })("src/app/api/friend-info/route.ts");
const { NextRequest } = require("next/server");
const get = (code) => GET(new NextRequest(`http://localhost/api/friend-info?code=${encodeURIComponent(code)}`));

lookup.rows.push({
  invite_code: "valid-code-1",
  display_name: "テスト",
  type_id: "festival-sun",
  scores: { E: 7, A: 7, O: 7, C: 7, N: 3 },
});

const found = await get("valid-code-1");
assert.equal(found.status, 200);
assert.equal((await found.json()).displayName, "テスト");

const missing = await get("no-such-code");
assert.equal(missing.status, 404);
assert.equal((await missing.json()).error, "invalid_code");

// 読み取りの失敗は「無効なリンク」にしない。
const errorLog = console.error;
console.error = () => {};
lookup.failure = { code: "57014", message: "canceling statement due to statement timeout" };
const failed = await get("valid-code-1");
console.error = errorLog;
assert.notEqual(failed.status, 404, "a failed lookup must not be reported as an invalid invite link");
assert.equal(failed.status, 503);
assert.notEqual((await failed.json()).error, "invalid_code");
console.log("PASS: a missing invite code is 404, a failed lookup is 503 (the page keeps the friend able to answer)");
