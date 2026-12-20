// 診断の保存で「招待元」(?source=) の値が招待コードの形でなくても、保存が成功することを確かめる。
// 例: LINE のメニューが付ける /diagnosis?source=line。以前は 50 問答えたあとの送信が必ず失敗していた。
// 外部サービスは使わない (保存 API を、メモリ上の DB の代わりで動かす)。
// Run: node scripts/diagnosis-source-invite-code-test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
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

// ===== サーバー: 保存 API =====
const users = [];
const db = {
  from(table) {
    assert.equal(table, "users");
    let insert, id, inviteCode;
    return {
      insert(value) { insert = value; return this; },
      select() { return this; },
      eq(column, value) {
        if (column === "id") id = value;
        if (column === "invite_code") inviteCode = value;
        return this;
      },
      single() {
        if (insert) { const row = { ...insert, id: randomUUID() }; users.push(row); return { data: row, error: null }; }
        const row = users.find((r) => (inviteCode ? r.invite_code === inviteCode : r.id === id));
        return row ? { data: row, error: null } : { data: null, error: { code: "PGRST116" } };
      },
      maybeSingle() { return this.single(); },
    };
  },
};
const serverStubs = {
  "@/lib/supabase-server": { supabaseAdmin: db }, "./supabase-server": { supabaseAdmin: db },
  "next/headers": { cookies: async () => ({ set() {} }) },
  "@/lib/origin-check": { checkOrigin: () => ({ ok: true }) },
  "@/lib/email": { sendDetailedReportEmail: () => { throw Error("unexpected email"); } },
  "@/lib/hoshiyomi/store": { ensureHoshiyomiCreditsFromPurchase: async () => ({ data: { total: 0 } }) },
  "@/lib/entitlements": Object.fromEntries(["hasHoshiyomiChatPurchase", "hasPremiumBundleAccess", "hasSelfReportAccess", "hasTarotAccess", "hasTakoAccess", "hasUnmeiAccess"].map((name) => [name, async () => false])),
};
const security = loader(serverStubs)("src/lib/api-security.ts");
serverStubs["@/lib/api-security"] = { ...security, consumeRateLimit: async () => ({ allowed: true }) };
const session = loader(serverStubs)("src/lib/session.ts");
serverStubs["@/lib/session"] = { ...session, getSession: async () => null };
const { POST } = loader(serverStubs)("src/app/api/diagnosis/route.ts");
const { NextRequest } = require("next/server");
const answers = Object.fromEntries(Array.from({ length: 50 }, (_, i) => [i + 1, 5]));
async function submit(sourceInviteCode) {
  const response = await POST(new NextRequest("http://localhost/api/diagnosis", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ answers, locale: "ja", sourceInviteCode }),
  }));
  return { status: response.status, body: await response.json(), saved: users.at(-1) };
}

const parent = await submit(undefined);
assert.equal(parent.status, 200);
assert.equal(parent.saved.source_user_id, null);

// 招待コードの形でない値: 以前は 400 "Invalid source invite code" で保存されなかった。
for (const notACode of ["line", "x", "twitter", "", "has space", "a".repeat(200), 123, { code: "x" }]) {
  const before = users.length;
  const result = await submit(notACode);
  assert.equal(result.status, 200, `source=${JSON.stringify(notACode)} must not block saving`);
  assert.equal(typeof result.body.ownerToken, "string");
  assert.equal(users.length, before + 1);
  assert.equal(result.saved.source_user_id, null, "a value that is not an invite code never links to a parent");
}

// 招待コードの形の値は、これまでどおり招待元にひも付く。存在しないコードはひも付かないだけ。
const child = await submit(parent.saved.invite_code);
assert.equal(child.status, 200);
assert.equal(child.saved.source_user_id, parent.saved.id);
assert.equal(child.saved.generation, (parent.saved.generation ?? 0) + 1);
const orphan = await submit("no-such-code-1234");
assert.equal(orphan.status, 200);
assert.equal(orphan.saved.source_user_id, null);
console.log("PASS server: a ?source= value that is not an invite code no longer blocks saving; real invite codes still link");

// ===== 画面: 送る招待元の決め方 =====
function storage() {
  const values = new Map();
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), removeItem: (key) => values.delete(key) };
}
globalThis.localStorage = storage();
const me = loader()("src/lib/me-attention.ts");
const realCode = parent.saved.invite_code;

assert.equal(me.resolveSourceInviteCode("line"), null);
assert.equal(me.resolveSourceInviteCode(null), null);
assert.equal(me.resolveSourceInviteCode(realCode), realCode);

// 修正前の画面が端末に残した、形の合わない値は捨てる (残っていると 7 日間、送信が失敗し続けていた)。
localStorage.setItem(me.ME_PENDING_SOURCE_KEY, JSON.stringify({ code: "twitter", at: Date.now() }));
assert.equal(me.readPendingSourceCode(), null);
assert.equal(localStorage.getItem(me.ME_PENDING_SOURCE_KEY), null);
me.savePendingSourceCode("twitter");
assert.equal(localStorage.getItem(me.ME_PENDING_SOURCE_KEY), null, "a value that is not an invite code is never stored");

// 保存してある招待コードは、URL に ?source=line が付いていても使う。URL の招待コードが最優先。
me.savePendingSourceCode(realCode);
assert.equal(me.readPendingSourceCode(), realCode);
assert.equal(me.resolveSourceInviteCode(null), realCode);
assert.equal(me.resolveSourceInviteCode("line"), realCode);
assert.equal(me.resolveSourceInviteCode("another-code-5678"), "another-code-5678");

// 画面とサーバーで「招待コードの形」の判定が食い違わない。
for (const value of ["line", "abcdefgh", "abcdefg", "a".repeat(128), "a".repeat(129), "ab_cd-EF12", "abc defgh", "日本語のコード12", null, undefined, 12345678]) {
  assert.equal(me.isSourceInviteCodeShaped(value), security.isSafeOpaqueToken(value), `shape check differs for ${JSON.stringify(value)}`);
}

// 端末の保存領域が使えなくても落ちない。
globalThis.localStorage = { getItem() { throw Error("denied"); }, setItem() { throw Error("denied"); }, removeItem() { throw Error("denied"); } };
assert.equal(me.resolveSourceInviteCode("line"), null);
assert.equal(me.resolveSourceInviteCode(realCode), realCode);
console.log("PASS client: only invite-code-shaped values are stored and sent");
