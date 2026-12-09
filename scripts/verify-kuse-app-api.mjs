import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { extname } from "node:path";
import { mock } from "node:test";

// Next.js のサーバー用マーカーと TypeScript の import を Node 上で解決する。
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") return nextResolve("next/dist/compiled/server-only/empty.js", context);
    if (specifier.startsWith("@/")) {
      return nextResolve(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context);
    }
    if (specifier.startsWith(".") && !extname(specifier) && context.parentURL?.endsWith(".ts")) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});

delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
delete process.env.KUSE_SITE_SECRET;

const { checkKuseAuth, kuseLinkedDiagnosis, scoreKuseAnswers } = await import("../src/lib/kuse-app-api.ts");
const { JA_DEFAULT_QUESTION_SET_ID: set, JA_QUESTION_SET_REVISION, JA_QUESTION_SETS } =
  await import("../src/lib/question-sets.ts");
const { calculateScores, calculateFacetScores } = await import("../src/lib/diagnosis.ts");
const { GET: questions } = await import("../src/app/api/app/v1/kuse/questions/route.ts");
const { POST: score } = await import("../src/app/api/app/v1/kuse/score/route.ts");
const { POST: link } = await import("../src/app/api/app/v1/kuse/link/route.ts");

const secret = "x".repeat(32);
const authorization = `Bearer ${secret}`;
assert.equal(checkKuseAuth(authorization, secret), null);
for (const header of [null, secret, `Basic ${secret}`, `${authorization}x`, authorization.slice(0, -1), `Bearer ${"y".repeat(32)}`]) {
  assert.equal(checkKuseAuth(header, secret), "unauthorized");
}
for (const missing of [undefined, "", secret.slice(1)]) {
  assert.equal(checkKuseAuth(`Bearer ${missing}`, missing), "not_configured");
}

function request(body, header = authorization) {
  return new Request("https://example.test/", {
    method: body === undefined ? "GET" : "POST",
    headers: { authorization: header },
    body: JSON.stringify(body),
  });
}

async function responseBody(response, status) {
  assert.equal(response.status, status);
  assert.equal(response.headers.get("cache-control"), "no-store");
  return response.json();
}

for (const [handler, body] of [[questions, undefined], [score, {}], [link, {}]]) {
  delete process.env.KUSE_SITE_SECRET;
  assert.deepEqual(await responseBody(await handler(request(body)), 503), { error: "not_configured" });
  process.env.KUSE_SITE_SECRET = secret;
  assert.deepEqual(await responseBody(await handler(request(body, "")), 401), { error: "unauthorized" });
}

const siteQuestions = JA_QUESTION_SETS[set];
const revision = String(JA_QUESTION_SET_REVISION);
const payload = await responseBody(await questions(request()), 200);
assert.equal(payload.questions.length, 50);
assert.deepEqual(payload, {
  set, revision, scale: 7, questions: siteQuestions.map(({ id, text }) => ({ id, text })),
});

const answers = Object.fromEntries(siteQuestions.map(({ id }) => [id, (id % 7) + 1]));
const submission = { set, revision, answers };
const factors = calculateScores(answers, siteQuestions);
const facets = calculateFacetScores(answers, siteQuestions);
assert.equal(Object.keys(factors).length, 5);
assert.equal(Object.keys(facets).length, 10);
assert.deepEqual(scoreKuseAnswers(submission), { status: 200, body: { factors, facets } });
assert.deepEqual(await responseBody(await score(request(submission)), 200), { factors, facets });
for (const change of [{ set: "old" }, { revision: "old" }, { revision: JA_QUESTION_SET_REVISION }]) {
  assert.deepEqual(await responseBody(await score(request({ ...submission, ...change })), 409),
    { error: "question_set_changed" });
}

const first = siteQuestions[0].id;
const missing = { ...answers };
delete missing[first];
for (const invalid of [undefined, null, [], missing, { ...answers, extra: 4 }, { ...missing, other: 4 },
  ...[0, 8, 1.5, "4", true, null].map(value => ({ ...answers, [first]: value }))]) {
  assert.deepEqual(await responseBody(await score(request({ ...submission, answers: invalid })), 400),
    { error: "invalid_answers" });
}
assert.deepEqual(await responseBody(await score(request({ pad: "x".repeat(8192) })), 413),
  { error: "invalid_answers" });
assert.deepEqual(await responseBody(await link(request({ email: "invalid" })), 400), { error: "invalid_email" });

const completedAt = "2026-01-02T03:04:05.000Z";
const row = { scores: { ...factors, fullCode: "private" }, diagnosis_completed_at: completedAt };
assert.deepEqual(kuseLinkedDiagnosis(row), { found: true, factors, facets: null, completedAt });
row.scores.facetScores = { ...facets, extra: "private" };
assert.deepEqual(kuseLinkedDiagnosis(row), { found: true, factors, facets, completedAt });
assert.throws(() => kuseLinkedDiagnosis({ ...row, scores: {} }));

// クライアントが組み立てる検索条件も検証する。fetch はすべてメモリ内で応答する。
let allowRequest = true;
let lookupResponse = () => Response.json([row]);
const lookups = [];
const limits = [];
mock.method(globalThis, "fetch", async (input, init) => {
  const url = new URL(input);
  if (url.pathname === "/rest/v1/rpc/consume_api_rate_limit") {
    limits.push(JSON.parse(init.body));
    return Response.json([{ allowed: allowRequest }]);
  }
  assert.equal(url.pathname, "/rest/v1/users");
  lookups.push(Object.fromEntries(url.searchParams));
  return lookupResponse();
});
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "offline-fixture";
const linkRequest = () => request({ email: " Example+Tag@Example.Test " });
assert.deepEqual(await responseBody(await link(linkRequest()), 200),
  { found: true, factors, facets, completedAt });
assert.deepEqual(lookups, [{
  select: "scores,diagnosis_completed_at", email: "eq.example+tag@example.test",
  acquisition_locale: "eq.ja", diagnosis_completed_at: "not.is.null",
  order: "diagnosis_completed_at.desc,created_at.desc", limit: "1",
}]);
lookupResponse = () => Response.json([]);
assert.deepEqual(await responseBody(await link(linkRequest()), 200), { found: false });
lookupResponse = () => Response.json({ message: "private database detail" }, { status: 400 });
const log = mock.method(console, "error", () => {});
assert.deepEqual(await responseBody(await link(linkRequest()), 502), { error: "lookup_failed" });
assert.deepEqual(log.mock.calls.map(call => call.arguments), [["[kuse/link] diagnosis lookup failed"]]);

allowRequest = false;
for (const [handler, body] of [[questions, undefined], [score, submission], [link, {}]]) {
  assert.deepEqual(await responseBody(await handler(request(body)), 429), { error: "rate_limited" });
}
assert.deepEqual(limits.slice(-3).map(limit => [limit.p_scope, limit.p_limit, limit.p_window_seconds]), [
  ["kuse-questions-ip", 120, 600], ["kuse-score-ip", 120, 600], ["kuse-link-ip", 120, 600],
]);
mock.restoreAll();
console.log(`PASS Kuse API • ${set} revision ${revision} • 50 questions, 5 factors, 10 facets`);
