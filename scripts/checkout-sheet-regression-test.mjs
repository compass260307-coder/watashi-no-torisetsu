import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import crypto from "node:crypto";
import ts from "typescript";
import { NextRequest, NextResponse } from "next/server.js";

// 実際のルートを読み込み、DB・Stripe・環境変数はテスト内だけで用意する。
const site = "https://checkout.example.test";
const preview = "https://preview.example.test";
const env = { NEXT_PUBLIC_SITE_URL: site };
function compile(file, imports = {}) {
  const exports = {};
  const js = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(js, {
    exports, console, URL, URLSearchParams, process: { env },
    require(name) {
      assert.ok(Object.hasOwn(imports, name), `Unexpected dependency: ${name}`);
      return imports[name];
    },
  }, { filename: file });
  return exports;
}

const ui = compile("src/lib/checkout-sheet.ts", { "server-only": {}, "node:crypto": crypto });
const policy = compile("src/lib/access-products.ts");
const pricing = compile("src/lib/full-access-pricing.ts", { "./access-products": policy });
const owner = { id: "owner", owner_token: "test-owner", email: "owner@example.test" };
const id = "cs_test_abc123";
const attempt = "b2334db3-5af3-405c-85bc-1834b855b3a8";
const amount = pricing.fullAccessQuoteForMarket("ja", false, "test").amountMinor;
const events = [];
const calls = [];
const lookups = [];
let session;
let buyer = owner;
const sessions = {
  async create(params, options) {
    calls.push(structuredClone({ params, options }));
    return { id, url: "https://stripe.example.test", client_secret: "mock", currency: "jpy", amount_total: amount };
  },
  async retrieve(sessionId) {
    lookups.push(sessionId);
    if (!session) throw new Error("unavailable");
    return session;
  },
};
const common = {
  "next/server": { NextResponse, after: task => task() },
  "@/lib/checkout-sheet": ui,
  "@/lib/stripe-server": { getStripe: () => ({ checkout: { sessions } }), getFullAccessPriceId: () => null },
};
const { GET } = compile("src/app/api/checkout/sheet-return/route.ts", common);
const { POST } = compile("src/app/api/checkout/create-full-access-session/route.ts", {
  ...common,
  "node:crypto": {},
  "@/lib/third-party-measurement": {},
  "@/lib/result-upgrade-screen-test": {},
  "@/lib/result-upgrade": {},
  "@/lib/session": {},
  "@/lib/line-result-upgrade": {},
  "@/lib/thirty-two-types": {},
  "@/lib/checkout-commerce-disclosure": compile("src/lib/checkout-commerce-disclosure.ts"),
  "@/lib/origin-check": { checkOrigin: () => ({ ok: true }) },
  "@/lib/api-security": {
    consumeRateLimit: async () => ({ allowed: true }),
    isSafeOpaqueToken: () => true,
    readJsonObject: async request => ({ ok: true, value: await request.json() }),
  },
  "@/lib/full-access-pricing": pricing,
  "@/lib/access-products": policy,
  "@/lib/full-access-checkout-server": {
    fullAccessMarketForRequest: () => "ja",
    resolveFullAccessBuyer: async () => buyer,
    resolveJaFullAccessPriceAssignment: async () => ({ arm: "test", enrolled: false }),
  },
  "@/lib/entitlements": {
    hasFullAccess: async () => false, hasSelfReportAccess: async () => false,
    getAccessPurchaseEntitlements: async () => policy.EMPTY_ACCESS_ENTITLEMENTS,
  },
  "@/lib/supabase-server": { supabaseAdmin: { from: () => ({
    insert: async row => { events.push(row); return { error: null }; },
  }) } },
  "@/lib/paywall-source": { normalizePaywallSource: () => "direct", DIRECT_PAYWALL_SOURCE: "direct" },
  "@/lib/checkout-key-copy-test": { checkoutKeyCopyAssignment: () => null },
  "@/lib/checkout-image-test": { checkoutImageAssignment: () => null },
  "@/lib/checkout-measurement": { normalizeCheckoutAttemptId: value => value },
  "@/lib/checkout-cancel-signature": { signCheckoutCancellation: () => "signature" },
});

async function checkout(overrides = {}, status = 200) {
  const count = calls.length;
  const response = await POST(new NextRequest(`${preview}/api/checkout/create-full-access-session`, {
    method: "POST",
    body: JSON.stringify({
      locale: "ja", product: "full_access", return_to: "tako", owner_token: owner.owner_token,
      paywall_version: policy.accessPaywallVersionForLocale("ja"), checkout_attempt_id: attempt,
      displayed_price_market: "ja", displayed_price_minor: amount, ...overrides,
    }),
  }));
  assert.equal(response.status, status);
  assert.equal(calls.length, count + Number(status === 200));
  return { ...calls[count], body: await response.json() };
}

const capable = { supports_sheet: true };
const hosted = await checkout();
assert.deepEqual(await checkout(capable), hosted);
assert.ok(hosted.params.custom_text && hosted.params.branding_settings);
assert.equal(hosted.params.ui_mode, undefined);
assert.equal(hosted.params.metadata.checkout_ui, undefined);
assert.equal(hosted.params.success_url, site + "/me/test-owner?paid=1&session_id={CHECKOUT_SESSION_ID}");
assert.match(hosted.params.cancel_url, /\/tako\/test-owner\?checkout=cancelled&.*checkout_cancel_signature=signature#fullaccess-promo$/);
assert.deepEqual(hosted.body, { sessionId: id, url: "https://stripe.example.test", amount, currency: "JPY" });
for (const { metadata } of events) {
  assert.equal(metadata.payment_method, "redirect");
  assert.equal(metadata.checkout_ui, undefined);
}
env.CHECKOUT_SHEET = "off";
assert.deepEqual(await checkout(capable), hosted);
env.CHECKOUT_SHEET = "on";
assert.deepEqual(await checkout(), hosted);
assert.deepEqual(await checkout({ supports_sheet: false }), hosted);
for (const invalid of [null, 1, "true"]) await checkout({ supports_sheet: invalid }, 400);
env.STRIPE_AUTOMATIC_TAX_ENABLED = "true";
assert.deepEqual(await checkout(capable), await checkout());
delete env.STRIPE_AUTOMATIC_TAX_ENABLED;
for (const override of [{ payment_method: "paypay" }, { ui_mode: "embedded" },
  { locale: "ko", paywall_version: policy.accessPaywallVersionForLocale("ko") }]) {
  assert.deepEqual(await checkout({ ...override, ...capable }), await checkout(override));
}
for (buyer of [null, { ...owner, owner_token: "" }, { ...owner, owner_token: "x".repeat(460) }]) {
  assert.deepEqual(await checkout(capable), await checkout());
}
buyer = owner;
events.length = 0;
const sheet = await checkout(capable);
const { metadata } = sheet.params;
assert.equal(sheet.params.ui_mode, "elements");
assert.equal(sheet.params.return_url, site + "/api/checkout/sheet-return?session_id={CHECKOUT_SESSION_ID}");
assert.deepEqual(sheet.params.payment_method_types, ["paypay", "card"]);
for (const field of ["custom_text", "branding_settings", "success_url", "cancel_url"]) {
  assert.ok(!(field in sheet.params));
}
assert.deepEqual(sheet.options, { idempotencyKey: "full-access:" + attempt });
assert.deepEqual(sheet.params.line_items, hosted.params.line_items);
assert.equal(sheet.params.customer_email, owner.email);
assert.equal(sheet.params.client_reference_id, owner.id);
assert.deepEqual(metadata, {
  ...hosted.params.metadata, checkout_ui: "sheet",
  sheet_success_path: hosted.params.success_url.slice(site.length),
  sheet_cancel_path: hosted.params.cancel_url.slice(site.length),
});
assert.deepEqual(sheet.body, {
  sessionId: id, clientSecret: "mock", checkoutUi: "sheet", emailKnown: true,
  completeUrl: "/api/checkout/sheet-return?session_id=" + id, amount, currency: "JPY",
});
assert.deepEqual(events.map(row => row.event_name), ["checkout_requested", "checkout_session_created"]);
for (const row of events) {
  assert.equal(row.metadata.payment_method, "sheet");
  assert.equal(row.metadata.checkout_ui, "sheet");
}

// シートを開けなかったときは、同じ人を Stripe の決済画面へ進め、その印だけを残す。
assert.equal(sheet.params.metadata.checkout_ui_test, undefined);
await checkout({ ...capable, sheet_fallback: "yes" }, 400);
const fallen = await checkout({ ...capable, sheet_fallback: true });
assert.deepEqual(fallen.body, hosted.body);
assert.deepEqual(fallen.params.metadata, { ...hosted.params.metadata, checkout_ui_fallback: "1" });

// A/B: 両方の群に同じ版を付け、群は人ごとに固定する。
env.CHECKOUT_SHEET = "test";
const test = ui.CHECKOUT_UI_TEST_VERSION;
const armOwner = arm => {
  for (let n = 0; ; n += 1) if (ui.checkoutUiArm("user-" + n) === arm) return { ...owner, id: "user-" + n };
};
for (const arm of ["stripe", "sheet"]) {
  buyer = armOwner(arm);
  const labels = { checkout_ui_test: test, checkout_ui_arm: arm };
  events.length = 0;
  const first = await checkout(capable);
  assert.deepEqual((await checkout(capable)).params, first.params);
  assert.equal(first.params.ui_mode, arm === "sheet" ? "elements" : undefined);
  assert.equal(first.body.checkoutUi, arm === "sheet" ? "sheet" : undefined);
  const plain = await checkout();
  assert.equal(plain.params.metadata.checkout_ui_test, undefined);
  if (arm === "stripe") {
    const { metadata, ...rest } = first.params;
    const { metadata: plainMetadata, ...plainRest } = plain.params;
    assert.deepEqual(rest, plainRest);
    assert.deepEqual(metadata, { ...plainMetadata, ...labels });
  }
  for (const row of events.slice(0, 4)) {
    for (const [key, value] of Object.entries(labels)) assert.equal(row.metadata[key], value);
  }
  const retry = await checkout({ ...capable, sheet_fallback: true });
  assert.equal(retry.params.ui_mode, undefined);
  assert.equal(retry.params.metadata.checkout_ui_arm, arm);
  assert.equal(retry.params.metadata.checkout_ui_fallback, arm === "sheet" ? "1" : undefined);
}
const sheetCount = Array.from({ length: 10000 }, (_, n) => ui.checkoutUiArm("split-" + n)).filter(arm => arm === "sheet").length;
assert.ok(Math.abs(sheetCount - 5000) < 200, `uneven split: ${sheetCount}`);
buyer = null;
assert.equal((await checkout(capable)).params.metadata.checkout_ui_test, undefined);
buyer = owner;

// スイッチを切ったあとも、作成済みの決済からは戻れる。
delete env.CHECKOUT_SHEET;
async function checkReturn(sessionId, destination) {
  const response = await GET(new NextRequest(`${preview}/api/checkout/sheet-return?session_id=${encodeURIComponent(sessionId)}`));
  assert.equal(response.status, 303);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("location"), destination);
}
for (const invalid of ["", "cs_bad", "cs_test_", "cs_live_invalid/id"]) await checkReturn(invalid, site + "/");
assert.deepEqual(lookups, []);
await checkReturn(id, site + "/");
session = { metadata: { ...metadata, checkout_ui: "other" }, payment_status: "paid" };
await checkReturn(id, site + "/");
session = { metadata, payment_status: "unpaid", status: "open" };
await checkReturn(id, hosted.params.cancel_url);
session.payment_status = "paid";
await checkReturn(id, hosted.params.success_url.replace("{CHECKOUT_SESSION_ID}", id));
session = { metadata, payment_status: "unpaid", status: "complete" };
env.VERCEL_ENV = "preview";
await checkReturn("cs_live_123", preview + "/me/test-owner?paid=1&session_id=cs_live_123");
assert.equal(lookups.at(-1), "cs_live_123");
for (const path of [undefined, "https://outside.test", "//outside.test", "/\\outside.test", "/\t/outside.test"]) {
  session = { metadata: { ...metadata, sheet_success_path: path, sheet_cancel_path: path }, status: "complete" };
  await checkReturn(id, preview + "/");
  session.status = "expired";
  await checkReturn(id, preview + "/");
}
console.log("Checkout sheet eligibility, A/B assignment, Stripe parameters and return redirects passed.");
