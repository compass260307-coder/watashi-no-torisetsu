import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const code = ts.transpileModule(
  readFileSync(new URL("../src/lib/cloudflare-billing.ts", import.meta.url), "utf8"),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  },
).outputText;
const config = { accountId: "a".repeat(32), token: "test-token" };
const endpoint = `https://api.cloudflare.com/client/v4/accounts/${config.accountId}/billable-usage`;

function loadBilling(...responses) {
  const exports = {};
  const urls = [];
  vm.runInNewContext(code, {
    exports,
    URLSearchParams,
    AbortSignal: {
      timeout(ms) {
        assert.equal(ms, 60_000);
        return AbortSignal.timeout(ms);
      },
    },
    require(name) {
      if (name === "server-only") return {};
      throw new Error(`Unexpected import ${name}`);
    },
    async fetch(url, options) {
      assert.equal(options.method ?? "GET", "GET");
      assert.equal(options.headers.Authorization, `Bearer ${config.token}`);
      assert.equal(options.cache, "no-store");
      assert.ok(options.signal instanceof AbortSignal);
      urls.push(url);
      assert.ok(responses.length, `Unexpected request ${url}`);
      return responses.shift();
    },
  });
  return { ...exports, urls };
}

function days(from, to) {
  const result = [];
  for (
    let day = Date.parse(from);
    day <= Date.parse(to);
    day += 86_400_000
  ) {
    result.push(new Date(day).toISOString().slice(0, 10));
  }
  return result;
}

function usage(day, billingPeriodStart, cost = 2) {
  return {
    BillingPeriodStart: billingPeriodStart,
    ChargePeriodStart: `${day}T00:00:00Z`,
    ChargePeriodEnd: new Date(Date.parse(day) + 86_400_000).toISOString(),
    BillingCurrency: "USD",
    ChargeCategory: "Usage",
    ServiceFamilyName: "Workers",
    EffectiveCost: cost,
    BilledCost: cost,
  };
}

const success = (result) => Response.json({ success: true, result });

{
  const currentDays = days("2026-11-28", "2026-12-13");
  const billing = loadBilling(
    success(currentDays.map((day) => usage(day, "2026-11-28"))),
  );
  const result = await billing.fetchCloudflareCharges(config, "2026-12-05", "2026-12-14");
  assert.deepEqual(billing.urls, [endpoint]);
  assert.equal(result.rows, currentDays.length);
  assert.deepEqual(Array.from(result.cells, (cell) => cell.day), currentDays);
}

{
  const previousDays = days("2026-12-20", "2026-12-28");
  const billing = loadBilling(
    success([usage("2026-12-28", "2026-12-28")]),
    success(previousDays.map((day) => usage(day, "2026-11-28", 5))),
  );
  const result = await billing.fetchCloudflareCharges(config, "2026-12-20", "2026-12-29");
  assert.deepEqual(billing.urls, [
    endpoint,
    `${endpoint}?from=2026-12-20&to=2026-12-28`,
  ]);
  assert.equal(result.rows, previousDays.length);
  assert.equal(result.invalid, 0);
  assert.deepEqual(Array.from(result.cells, (cell) => cell.day), previousDays);
  assert.deepEqual(Array.from(result.cells, (cell) => cell.effective), [
    ...Array(8).fill(5),
    2,
  ]);
  assert.equal(result.cells.at(-1).billed, 2);
  assert.equal(result.cells.at(-1).charges, 1);
}

{
  const billing = loadBilling(
    success([]),
    success([usage("2026-12-27", "2026-11-28")]),
  );
  const result = await billing.fetchCloudflareCharges(config, "2026-12-20", "2026-12-29");
  assert.deepEqual(billing.urls, [
    endpoint,
    `${endpoint}?from=2026-12-20&to=2026-12-29`,
  ]);
  assert.equal(result.rows, 1);
  assert.deepEqual(Array.from(result.cells, (cell) => cell.day), ["2026-12-27"]);
}

{
  const billing = loadBilling(
    success([
      usage("2026-12-29", "invalid"),
      { ...usage("2026-12-28"), ChargePeriodStart: "2026-12-29T02:00:00+03:00" },
    ]),
    success([usage("2026-12-27")]),
  );
  const result = await billing.fetchCloudflareCharges(config, "2026-12-20", "2026-12-29");
  assert.deepEqual(billing.urls, [
    endpoint,
    `${endpoint}?from=2026-12-20&to=2026-12-28`,
  ]);
  assert.equal(result.rows, 3);
}

{
  const billing = loadBilling(new Response("rate limited", { status: 429 }));
  await assert.rejects(
    billing.fetchCloudflareCharges(config, "2026-12-05", "2026-12-14"),
    (error) => error instanceof billing.CloudflareBillingError &&
      error.status === 429 && error.detail === "rate limited",
  );
}

for (const response of [
  Response.json({ success: false, result: [] }),
  Response.json({ success: true, result: null }),
  new Response("invalid JSON"),
]) {
  const billing = loadBilling(response);
  await assert.rejects(
    billing.fetchCloudflareCharges(config, "2026-12-05", "2026-12-14"),
    (error) => error instanceof billing.CloudflareBillingError &&
      error.status === 200 && error.detail === "unexpected_body",
  );
}

console.log("Cloudflare billing window tests passed.");
