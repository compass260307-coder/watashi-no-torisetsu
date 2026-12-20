import test from "node:test";
import assert from "node:assert/strict";
import { isolatedEnvironment, offline, origin, outboundGuard, requireIsolatedWorker } from "./cf-isolation.mjs";

test("shell overrides and app credentials cannot enter the isolated build", () => {
  const env = isolatedEnvironment({
    HOME: "/not-for-qa", PATH: "/bin", NODE_OPTIONS: "--require=unexpected",
    NEXT_PUBLIC_SITE_URL: "https://site.example", NEXT_PUBLIC_SUPABASE_URL: "https://database.example",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "unexpected", SUPABASE_SERVICE_ROLE_KEY: "unexpected",
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "unexpected", CLOUDFLARE_API_TOKEN: "unexpected",
    ANTHROPIC_API_KEY: "unexpected", GOOGLE_CLIENT_SECRET: "unexpected",
  });
  assert.equal(env.NEXT_PUBLIC_SITE_URL, origin);
  assert.equal(env.NEXT_PUBLIC_SUPABASE_URL, "https://supabase.invalid");
  assert.equal(env.NEXT_PUBLIC_SUPABASE_ANON_KEY, "offline");
  assert.equal(env.SUPABASE_SERVICE_ROLE_KEY, "offline");
  assert.equal(env.NEXT_PUBLIC_DISABLE_THIRD_PARTY_MEASUREMENT, "1");
  assert.equal(env.HOME, undefined);
  assert.doesNotMatch(JSON.stringify(env), /unexpected/);
});

test("only synthetic invitation queries get local empty results", async () => {
  const { counts, outboundService } = outboundGuard();
  const url = offline.NEXT_PUBLIC_SUPABASE_URL + "/rest/v1/users?invite_code=eq.localFixture&select=display_name";
  const headers = { apikey: "offline" };
  for (const path of [url, url + "%2Cscores"]) {
    const response = outboundService(new Request(path, { headers }));
    assert.deepEqual(await response.json(), []);
  }
  for (const req of [
    new Request(url.replace("supabase.invalid", "database.example"), { headers }),
    new Request(url.replace("localFixture", "another"), { headers }),
    new Request(url, { method: "POST", headers }),
    new Request(url), new Request("https://unrelated.example/"),
  ]) assert.equal(outboundService(req).status, 403);
  assert.deepEqual(counts, { probes: 0, fixtures: 2, blocked: 5 });
});

test("a regular server or redirect cannot pass the browser preflight", async t => {
  const mock = t.mock.method(globalThis, "fetch", async (_url, options) => {
    assert.equal(options.redirect, "error");
    return new Response("ordinary server");
  });
  await assert.rejects(requireIsolatedWorker("https://site.example"), /Unexpected QA origin/);
  assert.equal(mock.mock.callCount(), 0);
  await assert.rejects(requireIsolatedWorker(origin), /Unprotected/);
  mock.mock.mockImplementation(async () => new Response("isolated", { status: 403 }));
  await requireIsolatedWorker(origin);
});
