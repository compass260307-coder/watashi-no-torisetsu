// 診断したときの国と都道府県が、決めた形だけで残ることを確かめる。
// 外部サービスは使わない (DB と配信基盤の情報は、メモリ上の代わりを使う)。
// Run: node scripts/diagnosis-location-test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";
const root = resolve(import.meta.dirname, "..");
const read = (file) => readFileSync(resolve(root, file), "utf8");

function load(file, stubs = {}) {
  const code = ts.transpileModule(read(file), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const cjsModule = { exports: {} };
  new Function("require", "module", "exports", code)((name) => {
    if (name === "server-only") return {};
    if (name in stubs) return stubs[name];
    throw Error(`unexpected import: ${name}`);
  }, cjsModule, cjsModule.exports);
  return cjsModule.exports;
}

// ===== 値の形 =====
const locationModule = load("src/lib/diagnosis-location.ts");
const normalize = locationModule.normalizeDiagnosisLocation;
assert.deepEqual(normalize("JP", "13"), { country: "JP", prefecture: "13" });
assert.deepEqual(normalize("jp", "1"), { country: "JP", prefecture: "01" });
assert.deepEqual(normalize("JP", "47"), { country: "JP", prefecture: "47" });
for (const region of [null, undefined, "", "0", "00", "48", "130", "JP-13", "Tokyo"]) {
  assert.deepEqual(normalize("JP", region), { country: "JP", prefecture: null }, `region=${region}`);
}
assert.deepEqual(normalize("US", "13"), { country: "US", prefecture: null }, "regions outside Japan are not kept");
for (const country of [null, undefined, "", "XX", "T1", "JPN", "J", "日本"]) {
  assert.equal(normalize(country, "13"), null, `country=${country}`);
}

// ===== 配信基盤から読む値 =====
const forged = new Request("https://example.test", { headers: { "x-vercel-ip-country": "US", "x-vercel-ip-country-region": "TX" } });
let cf;
const cloudflare = load("src/lib/request-country.cloudflare.ts", {
  "@opennextjs/cloudflare": { getCloudflareContext: () => ({ cf }) },
});
cf = { country: "JP", regionCode: "27" };
assert.equal(cloudflare.platformRequestCountry(forged), "JP");
assert.equal(cloudflare.platformRequestRegionCode(forged), "27");
for (cf of [undefined, {}, { country: "JP", regionCode: null }]) {
  assert.equal(cloudflare.platformRequestRegionCode(forged), null, "a forged header is never used on Cloudflare");
}

// ===== 保存 =====
const writes = [];
let dbResult = async () => ({ error: null });
const { saveDiagnosisLocation } = load("src/lib/diagnosis-location-store.ts", {
  "@/lib/diagnosis-location": locationModule,
  "@/lib/request-country": cloudflare,
  "@/lib/supabase-server": { supabaseAdmin: { from: (table) => ({
    upsert: (row, options) => { writes.push({ table, row, options }); return dbResult(); },
  }) } },
});
cf = { country: "JP", regionCode: "27", city: "Osaka", latitude: "34.69", postalCode: "540-0008" };
await saveDiagnosisLocation("user-1", forged);
assert.equal(writes.length, 1);
assert.equal(writes[0].table, "user_diagnosis_locations");
assert.deepEqual(writes[0].options, { onConflict: "user_id" });
const { updated_at: updatedAt, ...row } = writes[0].row;
assert.ok(!Number.isNaN(Date.parse(updatedAt)));
assert.deepEqual(row, { user_id: "user-1", country: "JP", prefecture: "27" }, "only country and prefecture are stored");

cf = undefined;
await saveDiagnosisLocation("user-1", forged);
assert.equal(writes.length, 1, "an unknown country writes nothing");

// 表がまだ無い・DB が落ちているときも、診断の保存は止めない。
cf = { country: "KR" };
const originalError = console.error;
let logged = 0;
console.error = () => { logged += 1; };
dbResult = async () => ({ error: { code: "42P01", message: "missing table" } });
await saveDiagnosisLocation("user-1", forged);
dbResult = async () => { throw Error("db down"); };
await saveDiagnosisLocation("user-1", forged);
console.error = originalError;
assert.equal(logged, 2, "failures are logged, not thrown");

// 初回と再診断の両方で呼ぶ。
assert.equal(read("src/app/api/diagnosis/route.ts").match(/saveDiagnosisLocation\((?:savedUser|user)\.id, request\)/g)?.length, 2);
console.log("PASS: only country and prefecture are stored, forged headers are ignored, and failures never block a diagnosis");
