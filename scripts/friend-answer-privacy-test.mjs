// Offline regression test for both entry points to the Japanese per-question view.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const scale = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [i + 1, 4]));
const rows = ["ja", "en", "ko", "id", null, undefined].map((locale, i) => ({
  id: String(i), user_id: "owner", answers: { locale, v: 2, scale },
}));

function from(table) {
  const embedded = table === "friend_perceptions";
  assert.ok(embedded || table === "friend_answers");
  let selected = rows;
  return {
    select() { return this; },
    eq(field, value) {
      const key = field.replace(/^answer\./, "");
      selected = selected.filter(row => {
        if (key === "target_user_id") return row.user_id === value;
        if (key === "answers->>locale") return row.answers.locale === value;
        if (key === "answers->v") return row.answers.v === value;
        assert.ok(["id", "user_id"].includes(key));
        return row[key] === value;
      });
      return this;
    },
    async overrideTypes() {
      assert.ok(embedded);
      return { data: selected.map(({ id }) => ({ id, answer: { q1: 4, q2: 4, q3: 4 } })) };
    },
    async maybeSingle() {
      assert.ok(!embedded);
      return { data: selected.length ? { scale: selected[0].answers.scale } : null };
    },
  };
}

const imports = {
  "server-only": {}, "next/navigation": {}, "./entitlements": {},
  "./friend-questions-v2": { FRIEND_QUESTIONS_V2: Object.keys(scale).map(id => ({ id: Number(id) })) },
  "./sixteen-types": {}, "./supabase-server": { supabaseAdmin: { from } }, "./thirty-two-types": {},
};
const source = readFileSync("src/lib/friend-individual-result.ts", "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const api = {};
new Function("require", "exports", outputText)(name => imports[name], api);
assert.deepEqual([...await api.readFriendAnswerPreviews("owner")], [["0", [4, 4, 4]]]);
assert.deepEqual([...await api.readFriendAnswerPreviews("owner", "0")], [["0", [4]]]);
assert.equal((await api.readFriendScale("owner", "0")).length, 30);
for (const row of rows.slice(1)) {
  assert.equal((await api.readFriendAnswerPreviews("owner", row.id)).size, 0);
  assert.equal(await api.readFriendScale("owner", row.id), null);
}
assert.equal(await api.readFriendScale("other", "0"), null);
console.log("PASS: Japanese answer previews and detail exclude non-Japanese and unmarked submissions.");
