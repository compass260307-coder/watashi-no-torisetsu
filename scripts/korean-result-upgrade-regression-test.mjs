import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import { createHash, randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server.js';

// Exercise the real route with isolated session, DB and Stripe dependencies. No network or secrets.
const root = resolve(import.meta.dirname, '..');
function compile(path, overrides, env = {}, expose = []) {
  const exports = {};
  const output = ts.transpileModule(readFileSync(resolve(root, path), 'utf8') + expose.map(name => `\nexport { ${name} };`).join(''), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(output, { exports, console, URL, URLSearchParams, process: { env }, require(name) {
    if (name in overrides) return overrides[name];
    throw new Error(`Unexpected dependency: ${name}`);
  } }, { filename: path });
  return exports;
}
const policy = compile('src/lib/access-products.ts', {});
const pricing = compile('src/lib/full-access-pricing.ts', { './access-products': policy });
const answersLib = compile('src/lib/result-upgrade.ts', {});
const commerceDisclosure = compile('src/lib/checkout-commerce-disclosure.ts', {});
const copy = compile('src/i18n/result-upgrade.ts', {});
assert.deepEqual(Object.keys(copy.RESULT_UPGRADE_COPY.ko).sort(), Object.keys(copy.RESULT_UPGRADE_COPY.ja).sort());
assert.equal(answersLib.resultUpgradeQuestions('ko').length, 5);
assert(answersLib.resultUpgradeQuestions('ko').every(q => /[가-힣]/.test(q) && !/[ぁ-んァ-ン]/.test(q)));
const answers = ['산책하기', '새로운 요리', '차분한 사람', '서로 존중하기', '좋아하는 일을 하기'];
assert(answersLib.normalizeResultUpgradeAnswers(answers));
assert.equal(answersLib.normalizeResultUpgradeAnswers(answers.slice(0, 4)), null);
assert.equal(answersLib.normalizeResultUpgradeAnswers(['x'.repeat(501), ...answers.slice(1)]), null);

async function checkout({ full = true, selfReport = false, premium = false, purchaseFull = full, session = true, sessionId = 'owner', saved = answers, savedLocale = 'ko', dbError = false, country = 'KR', stripeMismatch = false, couponValid = true, jaPrice, cookieHeader = "", ...body } = {}) {
  const calls = [];
  const events = [];
  const buyer = { id: 'owner', owner_token: 'owner-token', email: 'owner@example.test' };
  const stripe = {
    checkout: { sessions: { create: async params => {
      calls.push(params);
      const price = params.line_items[0].price_data ?? { currency: 'krw', unit_amount: 4900 };
      const coupon = params.discounts?.[0].coupon;
      const off = coupon ? Number(coupon.match(/off(\d+)-/)[1]) * (price.currency === 'idr' ? 100 : 1) : 0;
      return { id: 'cs_test', url: 'https://checkout.example.test', client_secret: 'isolated',
        currency: price.currency, amount_total: price.unit_amount - off + (stripeMismatch ? 1 : 0) };
    } } },
    prices: { retrieve: async () => ({ active: true, type: 'one_time', currency: 'krw', unit_amount: 4900, tax_behavior: 'inclusive' }) },
    coupons: { retrieve: async id => {
      const currency = id.split('-').at(-1);
      return { id, valid: couponValid, currency,
        amount_off: Number(id.match(/off(\d+)-/)[1]) * (currency === 'idr' ? 100 : 1) };
    } },
  };
  const db = { from(table) { return { select() { return this; }, eq() { return this; },
    maybeSingle: async () => table === 'users' ? { data: buyer } : { data: { locale: savedLocale, answers: saved }, error: dbError ? { code: '42703' } : null },
    insert: async row => { if (table === "events") events.push(row.event_name); return { error: null }; },
  }; } };
  const server = compile('src/lib/full-access-checkout-server.ts', {
    'server-only': {}, '@/lib/full-access-pricing': pricing,
    'node:crypto': { createHash }, '@/lib/access-products': policy,
    '@/lib/request-country': compile('src/lib/request-country.ts', { 'server-only': {} }, { VERCEL: '1' }),
    '@/lib/session': { getSession: async () => session ? { ...buyer, id: sessionId } : null },
    '@/lib/supabase-server': { supabaseAdmin: db },
  }, { VERCEL: '1', FULL_ACCESS_JA_PRICE: jaPrice });
  const common = {
    '@/lib/checkout-sheet': compile('src/lib/checkout-sheet.ts', { 'server-only': {}, 'node:crypto': { createHash } }),
    "@/lib/third-party-measurement": compile("src/lib/third-party-measurement.ts", {}),
    '@/lib/full-access-pricing': pricing,
    '@/lib/full-access-checkout-server': server,
    'next/server': { NextResponse, after: task => task() },
    'node:crypto': { randomUUID },
    '@/lib/api-security': { consumeRateLimit: async () => ({ allowed: true }), isSafeOpaqueToken: () => true,
      readJsonObject: async request => ({ ok: true, value: await request.json() }) },
    '@/lib/line-result-upgrade': { getLineResultUpgradeSession: async () => null },
    '@/lib/session': { getSession: async () => session ? { ...buyer, id: sessionId } : null },
    '@/lib/entitlements': { hasFullAccess: async () => full, hasSelfReportAccess: async () => selfReport,
      hasPremiumBundleAccess: async () => premium, getAccessPurchaseEntitlements: async () => ({ full: purchaseFull, selfReport, premiumBundle: premium }) },
    '@/lib/access-products': policy,
    '@/lib/result-upgrade': answersLib,
    '@/lib/checkout-commerce-disclosure': commerceDisclosure,
    '@/lib/thirty-two-types': { allThirtyTwoTypeIds: () => [] },
    '@/lib/stripe-server': { getStripe: () => stripe, getFullAccessPriceId: () => 'price_full_4900' },
    '@/lib/origin-check': { checkOrigin: () => ({ ok: true }) },
    '@/lib/supabase-server': { supabaseAdmin: db },
    '@/lib/paywall-source': { DIRECT_PAYWALL_SOURCE: 'direct', normalizePaywallSource: x => x ?? 'direct' },
    '@/lib/checkout-key-copy-test': { checkoutKeyCopyAssignment: () => null },
    '@/lib/checkout-image-test': { checkoutImageAssignment: () => null },
    // 日本語Webの値札の画面の A/B。韓国語の決済では使わない。
    '@/lib/result-upgrade-screen-test': { RESULT_UPGRADE_SCREEN_TEST_VERSION: 'ja_result_upgrade_screen_v1_20261211', resultUpgradeScreenFor: async () => 'current' },
    '@/lib/checkout-measurement': { normalizeCheckoutAttemptId: x => x },
    '@/lib/checkout-cancel-signature': { signCheckoutCancellation: () => 'isolated-signature' },
  };
  const route = compile('src/app/api/checkout/create-full-access-session/route.ts', common);
  const quoteRoute = compile('src/app/api/checkout/full-access-price/route.ts', common);
  const headers = { cookie: cookieHeader, 'Content-Type': 'application/json', ...(country ? { 'x-vercel-ip-country': country } : {}) };
  const checkoutBody = { locale: 'ko', owner_token: 'owner-token', product: 'premium_bundle',
    paywall_source: 'result_upgrade_after_answers', paywall_version: policy.KO_SINGLE_FULL_ACCESS_PAYWALL_VERSION, ...body };
  const quoteResponse = await quoteRoute.POST(new NextRequest('http://localhost/api/checkout/full-access-price', {
    method: 'POST', headers, body: JSON.stringify({ locale: checkoutBody.locale, owner_token: checkoutBody.owner_token }),
  }));
  assert.equal(quoteResponse.headers.get('cache-control'), 'private, no-store');
  const quote = await quoteResponse.json();
  const request = new NextRequest('http://localhost/api/checkout/create-full-access-session', {
    method: 'POST', headers, body: JSON.stringify(checkoutBody),
  });
  const response = await route.POST(request);
  return { status: response.status, data: await response.json(), calls, quote, events, cookie: response.headers.get('set-cookie') };
}
const upgrade = await checkout();
assert.equal(upgrade.status, 200);
assert.equal(upgrade.data.amount, 8900);
assert.equal(upgrade.data.currency, 'KRW');
assert.match(upgrade.cookie, /wt_checkout_commerce_locale=ko/);
const params = upgrade.calls[0];
assert.equal(params.mode, 'payment');
assert.equal(params.line_items[0].price_data.unit_amount, 8900);
assert.equal(params.line_items[0].price_data.currency, 'krw');
assert.equal(params.line_items[0].price_data.tax_behavior, 'inclusive');
assert.equal(params.line_items[0].price_data.product_data.name, '결과 업그레이드');
assert.equal(params.discounts, undefined);
assert.equal(params.metadata.offer_version, policy.KO_RESULT_UPGRADE_OFFER_VERSION);
assert.equal(params.metadata.course_price_minor, '8900');
assert.equal(params.metadata.upgrade_from, 'full_access');
assert.match(params.success_url, /\/ko\/me\/owner-token/);
assert.equal(params.metadata.locale, 'ko');
assert.match(params.custom_text.submit.message, /5개 답변/);
assert.match(params.custom_text.submit.message, /1회 결제/);
assert.match(params.custom_text.submit.message, /\[판매 및 환불 안내\]\(http:\/\/localhost:3000\/ko\/legal\/commerce\)/);
assert(!params.custom_text.submit.message.includes('궁합 진단'));
for (const [input, expected] of [
  [{ full: false }, 409], [{ full: false, selfReport: true }, 409],
  [{ session: false }, 403], [{ sessionId: 'another-owner' }, 403],
  [{ saved: answers.slice(0, 4) }, 409], [{ savedLocale: 'ja' }, 409],
  [{ dbError: true }, 503], [{ premium: true }, 409],
  [{ product: 'self_report' }, 400], [{ paywall_source: 'direct' }, 400],
  [{ paywall_version: 'legacy' }, 409],
]) {
  const result = await checkout(input);
  assert.equal(result.status, expected, JSON.stringify(input));
  assert.equal(result.calls.length, 0, 'Rejected checkout must never call Stripe');
  assert.equal(result.cookie, null, 'Rejected checkout must not change the disclosure language');
}
const fullPurchase = { full: false, product: 'full_access', paywall_source: 'direct' };
const full = await checkout({ ...fullPurchase, displayed_price_market: 'ko', displayed_price_minor: 4900 });
assert.equal(full.status, 200);
assert.equal(full.data.amount, 4900);
// 韓国版完全版のCheckoutも日本版と同じく、クーポンを使わず₩4,900だけを「商品名 → 価格」で表示する。
assert.equal(full.calls[0].discounts, undefined);
assert.equal(full.calls[0].line_items[0].price_data.unit_amount, 4900);
assert.equal(full.calls[0].line_items[0].price_data.currency, 'krw');
assert.equal(full.calls[0].line_items[0].price_data.product_data.name, '완전판｜1회 결제 · 30일 환불 보장');
assert.equal('description' in full.calls[0].line_items[0].price_data.product_data, false);
assert.match(full.calls[0].custom_text.submit.message,
  /^결제 후 모든 진단 결과가 열려요\. \*\*자동 갱신·추가 청구는 없어요\.\*\* \[판매 및 환불 안내\]\(https?:\/\/[^)]+\/ko\/legal\/commerce\)를 확인해 주세요\.$/);
assert.equal(full.calls[0].metadata.checkout_display_version, 'ko_full_access_checkout_plain_4900_v1_20261117');
assert.equal(full.calls[0].metadata.offer_version, undefined);
assert.match(full.cookie, /wt_checkout_commerce_locale=ko/);
assert.match(full.calls[0].custom_text.submit.message, /\/ko\/legal\/commerce/);
// The server must ignore client-supplied advertising IDs without opt-in.
for (const value of ["", "denied", "invalid", "granted"]) {
  const result = await checkout({ ...fullPurchase, country: "US", locale: "en",
    displayed_price_market: "en", displayed_price_minor: 499, paywall_version: policy.accessPaywallVersionForLocale("en"),
    cookieHeader: "wt_en_measurement_v1=" + value, ttclid: "test-click", ttp: "test-browser" });
  assert.equal(result.status, 200, JSON.stringify(result.data));
  const { metadata } = result.calls[0];
  const allowed = value === "granted";
  assert.equal(metadata.ads_consent, allowed ? "granted" : "denied");
  assert.equal(metadata.ttclid, allowed ? "test-click" : undefined);
  assert.equal(metadata.ttp, allowed ? "test-browser" : undefined);
  assert.deepEqual(result.events, allowed ? ["checkout_requested", "checkout_session_created"] : []);
}
// Same language can pay in multiple markets, and changing language does not change the market price.
for (const [country, market, currency, minor, amount, label] of [
  ['JP', 'ja', 'jpy', 699, 699, '¥699'],
  ['KR', 'ko', 'krw', 4900, 4900, '₩4,900'],
  ['ID', 'id', 'idr', 4900000, 49000, 'Rp49.000'],
  ['FR', 'en', 'usd', 499, 4.99, 'US$4.99'],
  [null, 'en', 'usd', 499, 4.99, 'US$4.99'],
]) {
  for (const locale of ['ja', 'ko', 'en', 'id']) {
    const result = await checkout({ ...fullPurchase, country, locale,
      displayed_price_market: market, displayed_price_minor: minor,
      paywall_version: policy.accessPaywallVersionForLocale(locale) });
    assert.deepEqual(result.quote, { market, amountMinor: minor, ...(market === 'ja' ? { jaArm: 'test' } : {}) });
    assert.equal(pricing.formatFullAccessAmount(market, minor), label);
    assert.equal(result.status, 200, JSON.stringify(result.data));
    assert.equal(result.data.amount, amount);
    assert.equal(result.data.currency, currency.toUpperCase());
    assert.equal(result.calls[0].locale, locale);
    assert.equal(result.calls[0].adaptive_pricing.enabled, false);
    assert.equal(result.calls[0].metadata.price_market, market);
  }
}
const stale = { ...fullPurchase, country: 'JP' };
for (const quote of [{}, { displayed_price_market: 'en', displayed_price_minor: 499 },
  { displayed_price_market: 'ja', displayed_price_minor: 1 }]) {
  const result = await checkout({ ...stale, ...quote });
  assert.equal(result.status, 409);
  assert.equal(result.data.code, 'stale_paywall');
  assert.equal(result.calls.length, 0);
}
const japan = { ...stale, jaPrice: '499', displayed_price_market: 'ja', displayed_price_minor: 499 };
// ¥499 の群の日本版完全版のCheckoutはクーポンを使わず、¥499だけを「商品名 → 価格」で表示する。
const japanPlain = await checkout({ ...japan, locale: 'ja', paywall_version: policy.accessPaywallVersionForLocale('ja') });
assert.equal(japanPlain.status, 200, JSON.stringify(japanPlain.data));
assert.equal(japanPlain.data.amount, 499);
assert.equal(japanPlain.calls[0].discounts, undefined);
assert.equal(japanPlain.calls[0].line_items[0].price_data.unit_amount, 499);
assert.equal(japanPlain.calls[0].line_items[0].price_data.currency, 'jpy');
assert.equal(japanPlain.calls[0].line_items[0].price_data.product_data.name, '10個の特典すべて｜買い切り・30日返金保証');
assert.equal('description' in japanPlain.calls[0].line_items[0].price_data.product_data, false);
assert.equal(japanPlain.calls[0].custom_text.submit.message,
  'お支払い後、10個の特典がすべて利用可能になります。**自動更新・追加請求はありません。**');
assert.equal(japanPlain.calls[0].metadata.checkout_display_version, 'ja_full_access_checkout_plain_499_v5_20261208');
// 日本語表示でも他市場の価格では従来どおりの値引き表示を維持し、表示バージョンを付けない。
const japaneseAbroad = await checkout({ ...fullPurchase, country: 'FR', locale: 'ja',
  displayed_price_market: 'en', displayed_price_minor: 499, paywall_version: policy.accessPaywallVersionForLocale('ja') });
assert.equal(japaneseAbroad.status, 200, JSON.stringify(japaneseAbroad.data));
assert.equal(japaneseAbroad.calls[0].line_items[0].price_data.unit_amount, 1290);
assert.match(japaneseAbroad.calls[0].discounts[0].coupon, /-usd$/);
assert.equal(japaneseAbroad.calls[0].metadata.checkout_display_version, undefined);
const paypay = await checkout({ ...japan, payment_method: 'paypay' });
assert.equal(paypay.status, 200);
assert.equal(paypay.calls[0].payment_method_types[0], 'paypay');
assert.equal((await checkout({ ...japan, country: 'ID', payment_method: 'paypay' })).status, 409);
assert.equal((await checkout({ ...japan, country: 'ID', payment_method: 'paypay',
  displayed_price_market: 'id', displayed_price_minor: 4900000 })).status, 400);
const embedded = await checkout({ ...japan, ui_mode: 'embedded', couponValid: false });
assert.equal(embedded.status, 200);
assert.equal(embedded.calls[0].line_items[0].price_data.unit_amount, 499);
assert.equal(embedded.data.clientSecret, 'isolated');
const mismatch = await checkout({ ...japan, stripeMismatch: true });
assert.equal(mismatch.status, 503);
assert.equal(mismatch.data.url, undefined);
const legacy = await checkout({ ...fullPurchase, selfReport: true,
  displayed_price_market: 'ko', displayed_price_minor: 3000 });
assert.equal(legacy.status, 200);
assert.equal(legacy.quote.amountMinor, 3000);
assert.equal(legacy.data.amount, 3000);
console.log('Regional pricing passed: country × language, USD fallback, stale/forged quote rejection, PayPay, embedded Checkout and legacy KRW upgrade.');
const ja = await checkout({ locale: 'ja', paywall_version: policy.THREE_COURSE_PAYWALL_VERSION });
assert.equal(ja.status, 409);
assert.equal(ja.calls.length, 0, 'Japanese Web upgrades reject saved answers in another language');
console.log('Korean result upgrade regression passed; Japanese Web upgrades require answers in Japanese.');

const messages = [];
const email = compile('src/lib/email.ts', {
  './login-email': compile('src/lib/login-email.ts', {}),
  '@/lib/full-access-pricing': pricing,
  '@/lib/email-transport': { sendTransactionalEmail: async message => { messages.push(message); return true; } },
  '@/lib/access-products': policy,
  './site-url': { resolveSiteUrl: () => 'https://isolated.example.test' },
}, { RESEND_API_KEY: 'test-only-not-a-secret', RESEND_FROM_EMAIL: 'sender@example.test' });
await email.sendDetailedReportEmail({ to: 'owner@example.test', ownerToken: 'owner-token', ownerName: '<script>alert(1)</script>', locale: 'ko', product: 'premium_bundle', resultUpgrade: true, purchaseAmountMinor: 8900 });
assert.equal(messages.length, 1);
assert.match(messages[0].subject, /결과 업그레이드/);
assert.match(messages[0].text, /₩8,900/);
assert.match(messages[0].text, /5개 답변/);
assert.match(messages[0].text, /로그인/);
assert.match(messages[0].text, /30일/);
assert.match(messages[0].html, /&lt;script&gt;/);
assert(!messages[0].html.includes('<script>'));
assert(!messages[0].text.includes('프리미엄 코스'));
await email.sendDetailedReportEmail({ to: 'owner@example.test', ownerToken: 'owner-token', locale: 'ko', product: 'full_access', purchaseAmountMinor: 4900 });
assert.match(messages[1].text, /₩4,900/);
assert.match(messages[1].text, /완전판/);
await email.sendDetailedReportEmail({ to: 'owner@example.test', ownerToken: 'owner-token', locale: 'en',
  product: 'full_access', purchaseAmountMinor: 499, purchaseCurrency: 'jpy' });
assert.match(messages[2].text, /Complete Edition · ¥499/);
assert.match(messages[2].html, /Complete Edition · ¥499/);
console.log('Receipt regression passed: Korean upgrade details and escaped HTML; existing complete-edition receipt preserved.');

async function saveAnswers({ ownerToken = 'owner-token', locale = 'ko', values = answers, loggedIn = true, fullAccess = true, state = null } = {}) {
  const saves = [];
  const session = { id: 'owner', owner_token: 'owner-token' };
  const route = compile('src/app/api/result-upgrade/answers/route.ts', {
    'next/server': { NextResponse: { json: (value, options) => Response.json(value, options) } },
    '@/lib/api-security': { consumeRateLimit: async () => ({ allowed: true }), readJsonObject: async request => ({ ok: true, value: await request.json() }) },
    '@/lib/entitlements': { hasFullAccess: async () => fullAccess },
    '@/lib/origin-check': { checkOrigin: () => ({ ok: true }) },
    '@/lib/line-result-upgrade': { getResultUpgradeSession: async () => loggedIn ? session : null },
    '@/lib/result-upgrade': answersLib,
    '@/lib/result-upgrade-server': { isMissingResultUpgradeTable: () => false, resolveResultUpgradeBase: async () => ({ sourceTypeId: 'sparkle-dolphin__N', sourceCharacterPath: '/existing.webp' }) },
    '@/lib/supabase-server': { supabaseAdmin: { from() { return { select() { return this; }, eq() { return this; }, maybeSingle: async () => ({ data: state ? { state } : null }), upsert: async value => { saves.push(value); return { error: null }; } }; } } },
  });
  const response = await route.POST(new Request('http://localhost/api/result-upgrade/answers', { method: 'POST', body: JSON.stringify({ ownerToken, locale, answers: values }) }));
  return { status: response.status, saves };
}
const savedKo = await saveAnswers();
assert.equal(savedKo.status, 200);
assert.equal(savedKo.saves[0].locale, 'ko');
assert.equal(savedKo.saves[0].user_id, 'owner');
assert.equal(savedKo.saves[0].state, 'answers_ready');
assert.equal(savedKo.saves[0].answers.length, 5);
for (const [input, expected] of [[{ loggedIn: false }, 401], [{ fullAccess: false }, 403], [{ ownerToken: 'another-owner' }, 403], [{ locale: 'en' }, 400], [{ values: answers.slice(0, 4) }, 400], [{ state: 'ready' }, 409]]) {
  const result = await saveAnswers(input);
  assert.equal(result.status, expected);
  assert.equal(result.saves.length, 0);
}
console.log('Answer-saving regression passed: Korean locale, owner and purchase requirements, five valid answers, completed-result protection.');

const koreanTypes = compile('src/i18n/ko/result.ts', {});
const prompts = [];
const usageRecords = [];
const generation = compile('src/lib/result-upgrade/generate.ts', {
    '@/lib/entitlements': { hasPremiumBundleAccess: async () => true },
  'server-only': {},
  'node:crypto': { randomUUID },
  '@ai-sdk/google': {}, '@/lib/site-static-fetch': {},
  '@ai-sdk/anthropic': { anthropic: model => model },
  '@/lib/ai-spend-guard': compile('src/lib/ai-spend-guard.ts', {}),
  'ai': { createGateway: () => model => model, jsonSchema: schema => schema, Output: { object: options => options }, generateText: async options => { prompts.push(options); return { output: { personalizedTypeName: 'test' }, response: { id: 'isolated' }, usage: {}, finishReason: 'stop' }; } },
  '@/i18n/ko/result': koreanTypes,
  '@/lib/ai-usage.mjs': { aiSdkUsage: () => ({}), gatewayGenerationId: () => 'isolated', recordAiUsage: async (_db, record) => { usageRecords.push(record); } },
  '@/lib/site-url': { resolveSiteUrl: () => 'https://isolated.example.test' },
  '@/lib/supabase-server': { supabaseAdmin: {} },
  '@/lib/thirty-two-types': { allThirtyTwoTypeIds: () => Object.keys(koreanTypes.KO_RESULT_TYPES), thirtyTwoEssence: () => '日本語の元タイプ名' },
  '@/lib/sixteen-types': { sixteenTypes: {} },
  '@/lib/result-upgrade': answersLib,
}, {}, ['generatePersonalizedCopy']);
await generation.generatePersonalizedCopy({ user_id: 'owner', locale: 'ko', source_type_id: 'sparkle-dolphin__N', answers }, null, {}, 'isolated-generation', 1);
assert.match(prompts[0].system, /自然な韓国語だけ/);
assert.match(prompts[0].prompt, /韓国語版/);
assert(prompts[0].prompt.includes(koreanTypes.KO_RESULT_TYPES['sparkle-dolphin__N'].essence));
assert(answers.every(answer => prompts[0].prompt.includes(answer)));
assert(answersLib.resultUpgradeQuestions('ko').every(question => prompts[0].prompt.includes(question)));
assert.equal(prompts[0].output.schema.properties.reading.properties.sections.minItems, 5);
assert.equal(prompts[0].output.schema.properties.reading.properties.sections.maxItems, 5);
assert.equal(usageRecords[0].metadata.locale, 'ko');
await generation.generatePersonalizedCopy({ user_id: 'owner', locale: 'ja', source_type_id: 'sparkle-dolphin__N', answers }, null, {}, 'isolated-generation-ja', 1);
assert(!prompts[1].system.includes('韓国語だけ'));
assert(prompts[1].prompt.includes('日本語の元タイプ名'));
console.log('Generation prompt regression passed: Korean-only output instruction, Korean source type and five answers, five chapters and locale tracking; Japanese prompt preserved. No AI calls sent.');
