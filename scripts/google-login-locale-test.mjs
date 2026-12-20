// Exercise both Next.js handlers without Google credentials, mail or a database.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import * as google from "../src/lib/google-login.ts";
import * as accounts from "../src/lib/google-login-account.ts";
import { loginNotice } from "../src/lib/login-recovery.ts";

const require = createRequire(import.meta.url);
const { NextRequest } = require("next/server");
const base = "http://127.0.0.1:3476";
const headers = { origin: base, host: "127.0.0.1:3476" };
let configured = true;
let exchanges = 0;
let savedUser, link;
const db = {
  from(table) {
    return {
      select() { return this; }, eq() { return this; }, order() { return this; }, limit() { return this; },
      maybeSingle: async () => ({ data: null }),
      single: async () => ({ data: { id: "fixture" } }),
      insert(row) {
        if (table === "users") savedUser = row;
        else if (table === "magic_links") link = row;
        else assert.fail(table);
        return this;
      },
    };
  },
};
const fixtures = {
  "@/lib/google-login": {
    ...google,
    googleCredentials: () => configured ? { clientId: "fixture", clientSecret: "fixture" } : null,
    verifyGoogleIdentity: async token => token === "verified" ? "member@example.test" : null,
  },
  "@/lib/google-login-account": accounts,
  "@/lib/origin-check": { checkOrigin: () => ({ ok: true }) },
  "@/lib/session": { getSession: async () => null },
  "@/lib/diagnosis": { classifyType: () => "fixture" },
  "@/lib/placeholder-user": { PLACEHOLDER_SCORES: {} },
  "@/lib/supabase-server": { supabaseAdmin: db },
};
function route(name) {
  const source = readFileSync(new URL("../src/app/api/auth/google/" + name, import.meta.url), "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  new Function("exports", "require", "fetch", js)(exports, id => fixtures[id] ?? require(id), async (_, init) => {
    exchanges++;
    assert.equal(init.body.get("redirect_uri"), base + "/api/auth/google/callback");
    return Response.json({ id_token: init.body.get("code") });
  });
  return exports;
}
const start = route("route.ts");
const callback = route("callback/route.ts");
const location = response => new URL(response.headers.get("location"));
const begin = locale => start.POST(new NextRequest(base + "/api/auth/google", {
  method: "POST", headers, body: new URLSearchParams({ locale }),
}));
for (const [locale, prefix] of [["ja", ""], ["ko", "/ko"], ["en", "/en"]]) {
  const response = await begin(locale);
  const state = location(response).searchParams.get("state");
  const cookie = response.headers.get("set-cookie").split(";")[0];
  assert.equal(JSON.parse(response.cookies.get(google.GOOGLE_FLOW_COOKIE).value).locale, locale);
  const finish = async (params, jar = cookie) => location(await callback.GET(new NextRequest(
    base + "/api/auth/google/callback?" + new URLSearchParams({ state, ...params }), { headers: { ...headers, cookie: jar } },
  )));
  const count = exchanges;
  for (const [params, jar, reason] of [
    [{ error: "access_denied" }, cookie, "cancelled"],
    [{ code: "verified", state: "wrong" }, cookie, "failed"],
    [{ code: "verified" }, "", "failed"],
  ]) {
    const url = await finish(params, jar);
    assert.equal(url.pathname, prefix + "/login");
    assert.equal(url.searchParams.get("google_error"), reason);
  }
  assert.equal(exchanges, count);
  assert.equal((await finish({ code: "unverified" })).searchParams.get("google_error"), "email_link");
  const success = await finish({ code: "verified" });
  assert.equal(success.pathname, "/api/auth/verify-magic-link");
  assert.equal(success.searchParams.get("locale") ?? "ja", locale);
  assert.equal(savedUser.preferred_locale, locale);
  assert.equal(success.searchParams.get("token"), link.token);
}
configured = false;
assert.equal(location(await begin("en")).href, base + "/en/login?google_error=unavailable");
assert.equal(google.googleLoginLocale("unknown"), "ja");
assert.match(loginNotice("en", "cancelled"), /canceled Google sign-in/);
assert.match(loginNotice("en", "email_link"), /verify this email/);
assert.equal(loginNotice("en", "__proto__"), undefined);
console.log("PASS Google sign-in locale, callback failures, cancellation and simulated completion (ja, ko, en)");
