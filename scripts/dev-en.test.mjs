import test from "node:test";
import assert from "node:assert/strict";
import { localProfile } from "./dev-en.mjs";
import { DEVELOPMENT_DB_HOST } from "./check-dev-env.mjs";

const db = {
  NEXT_PUBLIC_SUPABASE_URL: "https://" + DEVELOPMENT_DB_HOST,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_fixture",
  SUPABASE_SERVICE_ROLE_KEY: "sb_secret_fixture",
};
const testKeys = {
  STRIPE_SECRET_KEY: "sk_test_fixture", NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_fixture",
  STRIPE_WEBHOOK_SECRET: "whsec_fixture",
};

test("local defaults isolate mail, measurement, payment and AI", () => {
  const { errors, env } = localProfile({ ...db, ...testKeys });
  assert.deepEqual(errors, []);
  assert.equal(env.NEXT_PUBLIC_SITE_URL, "http://127.0.0.1:3476");
  assert.equal(env.LOGIN_MAIL_MODE, "preview");
  assert.equal(env.NEXT_PUBLIC_DISABLE_THIRD_PARTY_MEASUREMENT, "1");
  for (const key of [...Object.keys(testKeys), "RESEND_API_KEY", "GOOGLE_CLIENT_SECRET", "CLAUDE_API_KEY", "ANTHROPIC_API_KEY"]) assert.equal(env[key], "");
});

test("reject wrong DB, live credentials and unsafe overrides without echoing values", () => {
  for (const override of [
    { NEXT_PUBLIC_SUPABASE_URL: "https://other.invalid" }, { SUPABASE_SERVICE_ROLE_KEY: "" },
    { STRIPE_SECRET_KEY: "sk_live_fixture" }, { NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_live_fixture" },
    { LOGIN_MAIL_MODE: "live" }, { RESEND_API_KEY: "fixture" }, { NEXT_PUBLIC_DISABLE_THIRD_PARTY_MEASUREMENT: "0" },
    { NODE_OPTIONS: "fixture" }, { ANTHROPIC_API_KEY: "fixture" },
  ]) {
    const { errors } = localProfile({ ...db, ...override });
    assert.ok(errors.length);
    assert.doesNotMatch(errors.join(" "), /fixture|other\.invalid/);
  }
});

test("checkout requires explicit opt-in and all three settings", () => {
  for (const key of Object.keys(testKeys)) assert.ok(localProfile({ ...db, ...testKeys, [key]: "" }, true).errors.length);
  const { errors, env } = localProfile({ ...db, ...testKeys }, true);
  assert.deepEqual(errors, []);
  assert.equal(env.STRIPE_SECRET_KEY, testKeys.STRIPE_SECRET_KEY);
});
