// 出生データの保存 (/api/birth-profile) の確かめ。
//   - 形の合わない値 (暦にない日付・未来の日付・長すぎる文字列・範囲外の緯度経度) は保存しない。
//   - 画面が送る形はすべて、これまでと同じ値で保存される。
//   - ログイン済みの人の保存にも、1 人あたりの回数制限が掛かる。
// 外部サービスは使わない。Run: node scripts/birth-profile-input-test.mjs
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

// ===== 入力の形 =====
const { parseBirthProfileInput } = loader()("src/lib/birth-profile-input.ts");
const now = new Date("2026-12-10T03:00:00Z");
const parse = (body) => parseBirthProfileInput(body, now);

// 画面が送る形 (フォーム・チャット)。
assert.deepEqual(parse({ birth_date: "1998-03-05", birth_time: "07:30", time_unknown: false, prefecture: "東京都", city: "渋谷区", analytics_page: "unmei" }), {
  ok: true,
  value: { birth_date: "1998-03-05", birth_time: "07:30", time_unknown: false, prefecture: "東京都", city: "渋谷区", latitude: null, longitude: null, place_unknown: false },
});
assert.deepEqual(parse({ birth_date: "2000-02-29", birth_time: null, time_unknown: true, prefecture: null, city: null, latitude: null, longitude: null, place_unknown: true }).value, {
  birth_date: "2000-02-29", birth_time: null, time_unknown: true, prefecture: null, city: null, latitude: null, longitude: null, place_unknown: true,
});
assert.deepEqual(parse({ birth_date: "1990-12-31", birth_time: "23:59:00", prefecture: "서울특별시", city: "", latitude: 37.5665, longitude: 126.978, place_unknown: false }).value, {
  birth_date: "1990-12-31", birth_time: "23:59:00", time_unknown: false, prefecture: "서울특별시", city: "", latitude: 37.5665, longitude: 126.978, place_unknown: false,
});
// 時刻不明のときは、送られてきた時刻を見ない (これまでどおり)。
assert.equal(parse({ birth_date: "1990-01-01", birth_time: "not a time", time_unknown: true }).value.birth_time, null);
// 今日・時差で 1 日先の日付は通る。
assert.equal(parse({ birth_date: "2026-12-10" }).ok, true);
assert.equal(parse({ birth_date: "2026-12-11" }).ok, true);
assert.equal(parse({ birth_date: "1900-01-01" }).ok, true);

// 保存しないもの。
for (const birth_date of [undefined, null, "", 19980305]) {
  assert.deepEqual(parse({ birth_date }), { ok: false, error: "birth_date required" });
}
for (const birth_date of ["1998/03/05", "1998-3-5", "98-03-05", "1998-02-30", "1998-13-01", "1998-00-10", "2026-12-12", "9999-01-01", "1899-12-31", "0001-01-01", "1998-03-05T00:00:00Z", "1998-03-05; drop table", "x".repeat(5000)]) {
  assert.deepEqual(parse({ birth_date }), { ok: false, error: "birth_date is invalid" }, `birth_date ${birth_date.slice(0, 24)}`);
}
for (const birth_time of ["", "7:30", "24:00", "12:60", "12:30:60", "noon", "12:30 PM", "x".repeat(5000)]) {
  assert.equal(parse({ birth_date: "1998-03-05", birth_time }).ok, false, `birth_time ${birth_time.slice(0, 12)}`);
}
assert.equal(parse({ birth_date: "1998-03-05", prefecture: "x".repeat(101) }).ok, false);
assert.equal(parse({ birth_date: "1998-03-05", city: "x".repeat(101) }).ok, false);
assert.equal(parse({ birth_date: "1998-03-05", prefecture: "x".repeat(100) }).ok, true);
for (const [latitude, longitude] of [[91, 0], [-90.01, 0], [0, 181], [0, -180.5], [1e308, 0]]) {
  assert.equal(parse({ birth_date: "1998-03-05", latitude, longitude }).ok, false, `coordinates ${latitude},${longitude}`);
}
assert.equal(parse({ birth_date: "1998-03-05", latitude: -90, longitude: 180 }).ok, true);
// 文字列でない場所・数値でない緯度経度は、これまでどおり「なし」として保存する。
assert.deepEqual(parse({ birth_date: "1998-03-05", prefecture: 13, city: ["x"], latitude: "35.6", longitude: null }).value, {
  birth_date: "1998-03-05", birth_time: null, time_unknown: false, prefecture: null, city: null, latitude: null, longitude: null, place_unknown: false,
});
console.log("PASS input: screen-shaped birth data passes unchanged; malformed dates, times, places and coordinates are refused");

// ===== 保存 API =====
const state = { upserts: [], userLimitAllowed: true, scopes: [] };
const db = {
  from(table) {
    return {
      upsert(row) { assert.equal(table, "birth_profiles"); state.upserts.push(row); return Promise.resolve({ error: null }); },
      insert() { return Promise.resolve({ error: null }); },
    };
  },
};
const stubs = {
  "@/lib/supabase-server": { supabaseAdmin: db },
  "@/lib/session": { getSession: async () => ({ id: "user-1", owner_token: "owner-token-1" }), createSession: async () => { throw new Error("unexpected guest session"); } },
  "@/lib/origin-check": { checkOrigin: () => ({ ok: true }) },
  "@/lib/diagnosis": { classifyType: () => "festival-sun" },
  "@/lib/placeholder-user": { PLACEHOLDER_SCORES: {} },
};
const security = loader(stubs)("src/lib/api-security.ts");
stubs["@/lib/api-security"] = {
  ...security,
  consumeRateLimit: async (_request, options) => {
    state.scopes.push(`${options.scope}:${options.identifier ?? "ip"}`);
    return { allowed: state.userLimitAllowed, remaining: null, retryAfterSeconds: 90, enforced: true };
  },
};
const { POST } = loader(stubs)("src/app/api/birth-profile/route.ts");
const { NextRequest } = require("next/server");
const post = (body) => POST(new NextRequest("http://localhost/api/birth-profile", {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
}));
const errorLog = console.error;
console.error = () => {}; // 出生図の計算 (別モジュール) はここでは動かさない。失敗しても保存は成功する作り。

const saved = await post({ birth_date: "1998-03-05", birth_time: "07:30", prefecture: "東京都", city: "渋谷区" });
assert.equal(saved.status, 200);
assert.equal(state.upserts.length, 1);
assert.equal(state.upserts[0].user_id, "user-1");
assert.equal(state.upserts[0].birth_date, "1998-03-05");
assert.equal(state.upserts[0].birth_time, "07:30");
assert.deepEqual(state.scopes, ["birth-profile-user:user-1"], "a signed-in save is counted per user");

const invalid = await post({ birth_date: "1998-02-30" });
assert.equal(invalid.status, 400);
assert.equal(state.upserts.length, 1, "malformed input is never stored");

state.userLimitAllowed = false;
const limited = await post({ birth_date: "1998-03-05" });
console.error = errorLog;
assert.equal(limited.status, 429);
assert.equal(limited.headers.get("Retry-After"), "90");
assert.equal(state.upserts.length, 1, "a rate-limited save is never stored");
console.log("PASS save: signed-in saves are rate-limited per user; malformed input is refused before storing");
