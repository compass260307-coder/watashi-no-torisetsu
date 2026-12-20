// 質問セット v2 の「版」の確かめ。向きを変えた質問は、答えた人が見た文の版の向きで採点する。
//   - これまでに出したすべての版 (1〜今の版) を、サーバーが採点できる
//     (版を上げたときに、ひとつ前の版の対応を足し忘れるとここで落ちる)。
//   - 知らない版の回答は、別の版の向きで黙って採点せず、保存 API がエラーを返す。
// 外部サービスは使わない。Run: node scripts/question-set-revision-test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { createRequire } from "node:module";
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

const load = loader();
const sets = load("src/lib/question-sets.ts");
const v2 = load("src/lib/questions-v2.ts");
const { questions: v1 } = load("src/lib/questions.ts");
const current = v2.QUESTIONS_V2_REVISION;
const reversedOf = (set) => set.map((q) => q.reversed).join("");

// 今の版・版なし (最初の版)。
assert.equal(sets.resolveQuestionSet("v2", "ja", current).questions, v2.questionsV2);
assert.equal(sets.resolveQuestionSet("v2", "ja", undefined).questions, v2.questionsV2Original);
assert.equal(sets.resolveQuestionSet("v2", "ja", 1).questions, v2.questionsV2Original);

// これまでに出したすべての版を採点できる。隣り合う版は向きが違う (違うから版を上げている)。
let previous = null;
for (let revision = 1; revision <= current; revision++) {
  const resolved = sets.resolveQuestionSet("v2", "ja", revision);
  assert.ok(resolved, `revision ${revision} of the Japanese v2 set must stay scorable`);
  assert.equal(resolved.id, "v2");
  assert.equal(resolved.questions.length, 50);
  if (previous) assert.notEqual(reversedOf(resolved.questions), previous, `revision ${revision} must differ from ${revision - 1}`);
  previous = reversedOf(resolved.questions);
}

// 知らない版は採点しない。
for (const unknown of [current + 1, 0, -1, 2.5, String(current), "abc", {}, true, NaN]) {
  assert.equal(sets.resolveQuestionSet("v2", "ja", unknown), null, `revision ${JSON.stringify(unknown)} must not be scored`);
}

// 版を使わないもの (韓国語版・v1・インドネシア語) は、これまでどおり。
assert.equal(sets.resolveQuestionSet("v2", "ko", undefined).questions, v2.questionsV2Original);
assert.equal(sets.resolveQuestionSet("v2", "ko", current + 1).questions, v2.questionsV2Original);
assert.equal(sets.resolveQuestionSet("v1", "ja", current + 1).questions, v1);
assert.deepEqual(sets.resolveQuestionSet("v2", "id", current + 1), { id: "v1", questions: v1 });
assert.equal(sets.resolveQuestionSet(undefined, "en").questions, v1);
assert.equal(sets.resolveQuestionSet("v1", "en").questions, v1);
assert.equal(sets.EN_QUESTION_SET_REVISION, current, "Review English scoring before changing the Japanese revision");
assert.equal(sets.resolveQuestionSet("v2", "en", 4).questions, v2.questionsV2);
for (const revision of [undefined, null, 1, 2, 3, "4", 5]) {
  assert.equal(sets.resolveQuestionSet("v2", "en", revision), null);
}
assert.equal(sets.resolveQuestionSet("v3", "en", 4), null);
assert.equal(sets.resolveQuestionSet(undefined, "en", 4), null);
assert.deepEqual(sets.resolveQuestionSet(undefined, "ja", undefined), { id: "v1", questions: v1 });
console.log(`PASS resolve: revisions 1-${current} are scorable, unknown revisions are refused, other locales unchanged`);

// 保存 API: 知らない版の回答は 400 を返し、何も保存しない。
const db = { from() { throw new Error("an answer with an unknown revision must not reach the database"); } };
const stubs = {
  "@/lib/supabase-server": { supabaseAdmin: db }, "./supabase-server": { supabaseAdmin: db },
  "next/headers": { cookies: async () => ({ set() {} }) },
  "@/lib/origin-check": { checkOrigin: () => ({ ok: true }) },
  "@/lib/email": {}, "@/lib/hoshiyomi/store": {}, "@/lib/entitlements": {},
};
const security = loader(stubs)("src/lib/api-security.ts");
stubs["@/lib/api-security"] = { ...security, consumeRateLimit: async () => ({ allowed: true }) };
stubs["@/lib/session"] = { getSession: async () => null, createSession: async () => { throw new Error("unexpected save"); } };
const { POST } = loader(stubs)("src/app/api/diagnosis/route.ts");
const { NextRequest } = require("next/server");
const answers = Object.fromEntries(Array.from({ length: 50 }, (_, i) => [i + 1, 5]));
function submit(locale, fields) {
  return POST(new NextRequest("http://localhost/api/diagnosis", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ answers, locale, ...fields }),
  }));
}
for (const [locale, revision] of [["ja", current + 1], ["en", undefined], ["en", 3], ["en", current + 1]]) {
  const response = await submit(locale, { questionSet: "v2", questionSetRevision: revision });
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /question set revision/i);
}
console.log("PASS save: unknown revisions are refused before anything is stored");

const { diagnose } = load("src/lib/diagnosis.ts");
const saved = [];
stubs["@/lib/session"].createSession = async payload => {
  saved.push(payload.scores);
  return { user: { id: "test" } };
};
answers[1] = 1;
for (const [fields, questions, id] of [
  [{}, v1, "v1"],
  [{ questionSet: "v1" }, v1, "v1"],
  [{ questionSet: "v2", questionSetRevision: 4 }, v2.questionsV2, "v2"],
]) {
  const response = await submit("en", fields);
  assert.equal(response.status, 200);
  const expected = diagnose(answers, questions);
  assert.deepEqual((await response.json()).scores, expected.scores);
  assert.deepEqual(saved.at(-1).facetScores, expected.facetScores);
  assert.equal(saved.at(-1).questionSet, id);
  assert.equal(saved.at(-1).questionSetRevision, fields.questionSetRevision);
}
assert.equal(saved.length, 3);
assert.notDeepEqual(saved[0].facetScores, saved[2].facetScores);
console.log("PASS English legacy, explicit v1 and revision 4 saves");
