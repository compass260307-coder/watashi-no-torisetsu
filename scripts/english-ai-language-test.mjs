// Offline regression tests. Model responses and the generation lock are local fixtures.
import assert from "node:assert/strict";
import { hasForeignText } from "../src/lib/english-ai-text.mjs";
import { runForUser, unmeiRepairInternals } from "../src/lib/unmei/generateWorker.mjs";
import { READING_TITLES, isReadingLocaleValid } from "../src/lib/unmei/reading-validation.mjs";

const reading = {
  locale: "en",
  hitokoto: "You tend to notice small changes.",
  sections: Object.entries(READING_TITLES.en).map(([id, title]) => ({
    id, title, subline: id === "grace" ? "" : "Openness 70% × Sun ↔ Venus",
    body: "You often remember what a friend was looking forward to. ".repeat(id === "chosen" ? 40 : id === "grace" ? 10 : 30).trim(),
  })),
};
assert.ok(isReadingLocaleValid(reading, "en"));
assert.equal(hasForeignText("José, how’s your week going? 🌙"), false);
assert.equal(hasForeignText("Dan and Ada both asked how you were doing."), false);
for (const text of ["Tarik napas pelan.", "Take a walk. 一緒に歩こう。", "오늘은 좋은 날입니다.", "Kamu sering mengingat hal kecil."]) {
  assert.ok(hasForeignText(text));
  for (const field of ["hitokoto", "body", "subline"]) {
    const mixed = structuredClone(reading);
    (field === "hitokoto" ? mixed : mixed.sections[0])[field] = text;
    assert.equal(isReadingLocaleValid(mixed, "en"), false);
  }
}

const { expressionRepairTargets, buildExpressionRepairPrompt } = unmeiRepairInternals;
assert.deepEqual(expressionRepairTargets(reading, "en").sections, []);
const draft = structuredClone(reading);
for (const [index, count] of [280, 303, 367, 110].entries()) {
  draft.sections[index].body = "Example ".repeat(count - 1) + (index === 1 ? "Perhaps." : "mighty.");
}
const targets = expressionRepairTargets(draft, "en");
assert.deepEqual(targets.sections.map(s => s.id), ["haichi", "kokoro", "chosen"]);
const instructions = buildExpressionRepairPrompt(draft, targets, "en");
assert.match(instructions, /280 words.*300–450/);
assert.match(instructions, /367 words.*400–550/);
assert.match(instructions, /forbidden uncertainty expression: perhaps/);
assert.doesNotMatch(instructions, /"id":"grace"|approximate length/);
assert.deepEqual(expressionRepairTargets(draft, "en", false).sections.map(s => s.id), ["kokoro"]);

async function simulate({ cached, correction, original = "今日はゆっくり休んでください。" }) {
  const mixed = structuredClone(reading);
  mixed.sections[1].body = original;
  const expected = structuredClone(reading);
  mixed.sections[0].subline = "Agreeableness80 with Mercury opposite Mars";
  expected.sections[0].subline = "Agreeableness 80% with Mercury opposite Mars";
  mixed.hitokoto = "Emotional sensitivity sits lower at 20. Honouring your values in 2027 at 90°.";
  expected.hitokoto = "Emotional sensitivity sits lower at 20%. Honoring your values in 2027 at 90°.";
  expected.sections[1].body += " A favor can go unrecognized. Openness 70% and Extraversion 0%.";
  const writes = [];
  const prompts = [];
  const fixture = {
    birth_profiles: { birth_date: "1999-05-06", birth_time: "12:00", latitude: 36, longitude: -119 },
    users: { preferred_locale: "en", scores: { O: 7, C: 4, E: 6, A: 8, N: 2 } },
    natal_readings: cached ? { model: "fixture", reading: mixed } : null,
  };
  const db = {
    from(table) {
      return {
        select() { return this; }, eq() { return this; },
        insert() { return {}; }, upsert() {},
        update(row) {
          if (table === "natal_readings") writes.push(row);
          return this;
        },
        maybeSingle() { return { data: writes.length ? { user_id: "test" } : fixture[table] }; },
      };
    },
    rpc(name, args) {
      assert.equal(name, "acquire_natal_reading_generation");
      assert.equal(args.p_replace_ready, cached);
      return { data: { acquired: true, generation_key: "fixture", attempts: 0 } };
    },
  };
  const previousFetch = globalThis.fetch;
  const previousKey = process.env.CLAUDE_API_KEY;
  process.env.CLAUDE_API_KEY = "offline";
  globalThis.fetch = async (_, options) => {
    prompts.push(JSON.parse(options.body).messages[0].content);
    if (!cached && prompts.length === 1) {
      return Response.json({ content: [{ type: "text", text: JSON.stringify(mixed) }] });
    }
    if (!correction) throw Error("simulated offline failure");
    const patch = { sections: [{ id: "kokoro", body: correction + " A favour can go unrecognised. Openness 70% and Extraversion0." }] };
    return Response.json({ content: [{ type: "text", text: JSON.stringify(patch) }] });
  };
  try {
    const result = await runForUser(db, "test", { locale: "en" });
    assert.equal(prompts.length, cached ? 1 : 2);
    assert.match(prompts.at(-1), /Target language: English/);
    assert.doesNotMatch(prompts.at(-1), /"id":"haichi"/);
    assert.equal(writes.length, 1);
    if (correction === reading.sections[1].body) {
      assert.equal(result.ok, true);
      assert.deepEqual(writes[0].reading, expected);
    } else {
      assert.equal(result.attempts, 1);
      assert.equal(writes[0].model, "failed");
      assert.equal(writes[0].reading.sections, undefined);
    }
  } finally {
    globalThis.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.CLAUDE_API_KEY;
    else process.env.CLAUDE_API_KEY = previousKey;
  }
}
for (const cached of [false, true]) {
  for (const correction of [reading.sections[1].body, "오늘은 좋은 날입니다.", null]) {
    await simulate({ cached, correction });
  }
}
console.log("PASS English reading language checks, targeted repair, invalid repair and failure recovery");

for (const original of ["Very short.", draft.sections[1].body]) {
  for (const correction of [reading.sections[1].body, "Still short.", draft.sections[1].body, null]) {
    await simulate({ cached: false, original, correction });
  }
}
console.log("PASS English chapter minimums, prohibited words, selective repair and failed repair");
