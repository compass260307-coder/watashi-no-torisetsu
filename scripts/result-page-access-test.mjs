import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import { createClient } from '@supabase/supabase-js';

// 結果ページ (/me) の購入判定を、まとめて読む関数に置き換えても
// 4つの判定 (自己分析・完全版・プレミアム・運命の設計図) が今と同じになることを確かめる。
// 本物の DB と .env は使わない。

const root = resolve(import.meta.dirname, '..');
function modules(overrides = {}) {
  const cache = new Map();
  function load(path) {
    path = resolve(root, path);
    if (cache.has(path)) return cache.get(path);
    const exports = {};
    cache.set(path, exports);
    const output = ts.transpileModule(readFileSync(path, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const context = { exports, console, AbortController, URLSearchParams,
      require(name) {
        if (name in overrides) return overrides[name];
        if (name === 'server-only') return {};
        if (name.startsWith('@/')) return load(`src/${name.slice(2)}.ts`);
        if (name.startsWith('.')) return load(resolve(dirname(path), `${name}.ts`));
        throw new Error(`Unexpected dependency: ${name}`);
      },
    };
    vm.runInNewContext(output, context, { filename: path });
    return exports;
  }
  return load;
}
const json = (value) => JSON.parse(JSON.stringify(value));
const owner = (id = 'a', extra = {}) => ({ id, owner_token: `token-${id}`, email: 'same@example.test', plan: 'free', unmei: false, ...extra });
const payment = (kind, extra = {}) => ({ id: `p-${kind}-${extra.user_id ?? 'a'}`, user_id: 'a', payment_kind: kind, status: 'completed',
  paid_at: '2026-10-01T00:00:00Z', created_at: '2026-10-01T00:00:00Z', metadata: {}, ...extra });
const policy = modules()('src/lib/access-products.ts');
const currentMetadata = { hoshiyomi_chat_policy: policy.HOSHIYOMI_CHAT_POLICY_FULL_ALL_INCLUDED, tarot_access_policy: policy.TAROT_ACCESS_POLICY_FULL_INCLUDED };

function database(users, payments = [], balances = []) {
  const calls = [];
  let fail = false;
  let relationFailure = false;
  function matching(row, params, ignoreEmbedded = false) {
    for (const [key, filter] of params) {
      if (['select', 'order', 'limit', 'offset'].includes(key) || (ignoreEmbedded && key.includes('.'))) continue;
      if (filter.startsWith('eq.') && String(row[key]) !== filter.slice(3)) return false;
      if (filter.startsWith('in.(') && !filter.slice(4, -1).split(',').includes(String(row[key]))) return false;
    }
    return true;
  }
  const fetcher = async (input, init = {}) => {
    const url = new URL(input);
    const table = url.pathname.split('/').at(-1);
    calls.push({ table, method: init.method ?? 'GET' });
    if (relationFailure && url.searchParams.get('select')?.includes('payment_history(')) {
      return new Response(JSON.stringify({ code: 'PGRST200', message: 'missing relationship' }), { status: 400 });
    }
    if (fail) return new Response(JSON.stringify({ code: '08006', message: 'test outage' }), { status: 503 });
    if (url.pathname.includes('/rpc/')) return new Response('[]');
    let rows = table === 'users' ? users : table === 'payment_history' ? payments : balances;
    rows = rows.filter(row => matching(row, url.searchParams, table === 'users'));
    const select = url.searchParams.get('select') ?? '';
    if (table === 'users' && select.includes('payment_history(')) {
      rows = rows.map(row => ({ ...row, payment_history: payments.filter(p => p.user_id === row.id && p.status === 'completed' &&
        ['self_report', 'full_access', 'premium_bundle', 'tako_unlock'].includes(p.payment_kind)),
      hoshiyomi_credit_balances: balances.find(b => b.user_id === row.id) ?? null }));
    }
    if (table === 'payment_history') {
      rows = rows.toSorted((a, b) => String(a.paid_at ?? '').localeCompare(String(b.paid_at ?? '')) ||
        String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')));
    }
    const limit = url.searchParams.get('limit');
    if (limit) rows = rows.slice(0, Number(limit));
    const prefer = init.headers?.Prefer ?? init.headers?.prefer ?? '';
    const headers = { 'content-range': `0-${Math.max(0, rows.length - 1)}/${rows.length}` };
    if ((init.method ?? 'GET') === 'HEAD' || String(prefer).includes('count=exact')) {
      return new Response((init.method ?? 'GET') === 'HEAD' ? null : JSON.stringify(rows), { headers });
    }
    return new Response(JSON.stringify(rows), { headers });
  };
  const client = createClient('https://isolated.example.test', 'not-a-secret-test-key', { auth: { persistSession: false }, global: { fetch: fetcher } });
  const load = modules({ './supabase-server': { supabaseAdmin: client }, '@/lib/supabase-server': { supabaseAdmin: client } });
  return { calls, load, fail: () => { fail = true; }, missingRelation: () => { relationFailure = true; } };
}

// 今の結果ページ (MeResultPage) と同じ呼び方: 4つの判定を別々に呼ぶ。
async function previous(db, userId) {
  const e = db.load('src/lib/entitlements.ts');
  const [selfReport, full, premiumBundle, unmei] = await Promise.all([
    e.hasSelfReportAccess(userId),
    e.hasFullAccess(userId),
    e.hasPremiumBundleAccess(userId),
    e.hasUnmeiAccess(userId),
  ]);
  return { selfReport, full, premiumBundle, unmei };
}
async function current(db, userId) {
  const statusServer = db.load('src/lib/full-access-status-server.ts');
  assert.equal(typeof statusServer.getResultPageAccess, 'function', 'getResultPageAccess must be exported');
  return statusServer.getResultPageAccess(userId);
}

const fixtures = [
  ['unpaid/no email', [owner('a', { email: null })], []],
  ['unpaid/email', [owner()], []],
  ['full purchase', [owner('a', { plan: 'full', unmei: true })], [payment('full_access', { metadata: currentMetadata })]],
  ['upsell purchase', [owner('a', { plan: 'full', unmei: true })], [payment('full_access'), payment('premium_bundle', { paid_at: '2026-10-02T00:00:00Z', metadata: { upgrade_from: 'full_access' } })]],
  ['legacy plan only', [owner('a', { plan: 'full' })], []],
  ['legacy plan on same-email row', [owner(), owner('b', { plan: 'full' })], []],
  ['unmei flag on same-email row', [owner(), owner('b', { unmei: true })], []],
  ['self-report', [owner()], [payment('self_report')]],
  ['self-report on same-email row', [owner(), owner('b')], [payment('self_report', { user_id: 'b' })]],
  ['self-report without email', [owner('a', { email: null })], [payment('self_report')]],
  ['friend unlock only', [owner()], [payment('tako_unlock')]],
  ['same-email recovery', [owner(), owner('b', { plan: 'full', unmei: true })], [payment('premium_bundle', { user_id: 'b' })]],
  ['refund invalidates upsell prerequisite', [owner()], [payment('full_access', { status: 'refunded' }), payment('premium_bundle', { metadata: { upgrade_from: 'full_access' } })]],
  ['self-report upgraded to full', [owner('a', { plan: 'full' })], [payment('self_report'), payment('full_access', { paid_at: '2026-10-02T00:00:00Z', metadata: { upgrade_from: 'self_report' } })]],
  ['different email never grants', [owner(), owner('b', { email: 'other@example.test', plan: 'full', unmei: true })], [payment('premium_bundle', { user_id: 'b' })]],
  ['payment before plan/webhook', [owner()], [payment('full_access')]],
  ['explicit old exclusions', [owner('a', { plan: 'full' })], [payment('full_access', { metadata: { destiny_access_policy: policy.DESTINY_ACCESS_POLICY_PREMIUM_ONLY } })]],
  ['user row missing', [], []],
];

for (const [name, users, payments] of fixtures) {
  const before = database(json(users), json(payments));
  const after = database(json(users), json(payments));
  const expected = json(await previous(before, 'a'));
  const actual = json(await current(after, 'a'));
  assert.deepEqual(actual, expected, name);
  const row = users.find(user => user.id === 'a');
  // 行が無いとき (通常は起きない) は、以前の個別判定にそのまま任せる。
  if (row) assert.equal(after.calls.length, row.email ? 2 : 1, `${name}: reads`);
  assert.ok(after.calls.every(call => ['GET', 'HEAD'].includes(call.method)), `${name}: result page must only read`);
  assert.ok(after.calls.every(call => !call.table.startsWith('grant_')), `${name}: no credit grants on the result page`);
  console.log(`${name}: same flags ${JSON.stringify(actual)}; Supabase ${before.calls.length} -> ${after.calls.length}`);
}

// 読めなかったときは、今の4つの判定に戻す (例外で結果ページを止めない)。
{
  const before = database([owner('a', { plan: 'full' })], [payment('full_access')]);
  const after = database([owner('a', { plan: 'full' })], [payment('full_access')]);
  before.fail(); after.fail();
  assert.deepEqual(json(await current(after, 'a')), json(await previous(before, 'a')), 'outage keeps the old answer');
}
{
  const users = [owner('a', { plan: 'full', unmei: true })];
  const payments = [payment('full_access', { metadata: currentMetadata })];
  const before = database(json(users), json(payments));
  const after = database(json(users), json(payments));
  after.missingRelation();
  assert.deepEqual(json(await current(after, 'a')), json(await previous(before, 'a')), 'missing relationship uses the old checks');
}
{
  const users = Array.from({ length: 51 }, (_, index) => owner(index === 0 ? 'a' : `related-${index}`));
  users.at(-1).plan = 'full'; users.at(-1).unmei = true;
  const before = database(json(users)); const after = database(json(users));
  assert.deepEqual(json(await current(after, 'a')), json(await previous(before, 'a')), '50+ same-email rows use the old checks');
}

console.log('Result page access checks passed: same four flags, 1-2 reads, old checks on failure.');

// 結果ページが、この関数を使っていること (4つの個別判定を直接呼ばない)。
{
  const page = readFileSync(resolve(root, 'src/components/result/MeResultPage.tsx'), 'utf8');
  assert.match(page, /getResultPageAccess\(user\.id/);
  for (const name of ['hasSelfReportAccess', 'hasFullAccess(', 'hasPremiumBundleAccess', 'hasUnmeiAccess']) {
    assert.ok(!page.includes(name), `MeResultPage should not call ${name} directly`);
  }
}
