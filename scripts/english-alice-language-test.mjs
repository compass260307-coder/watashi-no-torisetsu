// Exercise the actual message stream with in-memory chat history and no network.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import { hasForeignText, normalizeAmericanSpelling } from "../src/lib/english-ai-text.mjs";
import { isReadingLocaleValid, READING_TITLES } from "../src/lib/unmei/reading-validation.mjs";

const require = createRequire(import.meta.url);
function load(file, dependencies) {
  const source = readFileSync(file, "utf8");
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  new Function("exports", "require", "console", code)(exports, (name) => {
    assert.ok(name in dependencies, name);
    return dependencies[name];
  }, { error() {} });
  return exports;
}
const turn = (id, text, locale) => ({
  id, role: "assistant", parts: [{ type: "text", text }],
  ...(locale ? { metadata: { locale } } : {}),
});
const history = [
  turn("old", "前の会話"), turn("id", "Foreign context", "id"),
  turn("english", "We talked about your pottery class.", "en"),
];
let reading = { locale: "ja", hitokoto: "過去の鑑定" };
const supabaseAdmin = {
  from(table) {
    return {
      select() { return this; }, eq() { return this; },
      maybeSingle() { return { data: table === "users" ? { preferred_locale: "ja" } : { reading } }; },
    };
  },
};
const services = { "@/lib/supabase-server": { supabaseAdmin } };
const prompt = load("src/lib/hoshiyomi/prompt.ts", {
  ...services,
  "server-only": {},
  "@/lib/unmei/reading-validation.mjs": { isReadingLocaleValid },
  "@/lib/unmei/prompt-inputs": { resolveUnmeiPromptInputs: () => ({}) },
  "@/lib/thirty-two-types": {},
  "@/lib/thirty-two-content/type-summary-32": {},
});
let reply, input, saved, committed;
const { POST } = load("src/app/api/hoshiyomi/chat/route.ts", {
  ...services, ai: require("ai"), "next/server": require("next/server"),
  "@/lib/hoshiyomi/prompt": prompt,
  "@/lib/english-ai-text.mjs": { hasForeignText, normalizeAmericanSpelling },
  "@/lib/claude.mjs": { callClaude(args) { input = args; return { text: reply }; } },
  "@/lib/ai-usage.mjs": { anthropicUsage: () => ({}), recordAiUsage() {} },
  "@/lib/session": { getSession: () => ({ id: "test" }) },
  "@/lib/entitlements": { hasFullAccess: () => true },
  "@/lib/origin-check": { checkOrigin: () => ({ ok: true }) },
  "@/lib/api-security": {
    readJsonObject: async request => ({ ok: true, value: await request.json() }),
    isSafeOpaqueToken: () => true, consumeRateLimit: () => ({ allowed: true }),
  },
  "@/lib/hoshiyomi/store": {
    ensureHoshiyomiCreditsFromPurchase: () => ({ available: true, data: { total: 30 } }),
    loadHoshiyomiConversation: () => history,
    reserveHoshiyomiMessage: () => ({ allowed: true, ownerId: "test" }),
    settleHoshiyomiMessage: (_, __, commit) => { committed = commit; },
    saveHoshiyomiConversation: ({ messages }) => { saved = messages; },
  },
});
assert.equal(normalizeAmericanSpelling("HONOURING Colour https://example.com/colour colour@example.com"), "HONORING Color https://example.com/colour colour@example.com");
const british = "Honouring a friendship can go unrecognised.";
const safeReplies = [british, "Thanks for sharing.", "You can’t tell how they feel from that alone. Give them space.", "We cannot say they definitely like you."];
for (reply of [...safeReplies, 'Most of the time, "I’m too busy" really means exactly that: their schedule is full.', "They definitely like you.", "日本語です。", "Take care. またね。", "안녕하세요.", "Kamu sering mengingat hal kecil.", ""]) {
  saved = committed = input = undefined;
  const response = await POST(new Request("http://localhost/chat", {
    method: "POST", body: JSON.stringify({
      locale: "en", id: "fixture001",
      message: { id: "question", role: "user", parts: [{ type: "text", text: "How do I start?" }] },
    }),
  }));
  const text = await response.text();
  assert.doesNotMatch(input.system, /過去の鑑定/);
  assert.doesNotMatch(input.prompt, /前の会話|Foreign context/);
  assert.match(input.prompt, /pottery class/);
  assert.match(input.prompt, /How do I start/);
  assert.match(input.system, /Do not infer another person/);
  const accepted = safeReplies.includes(reply);
  assert.equal(committed, accepted);
  if (accepted) {
    const expected = reply === british ? "Honoring a friendship can go unrecognized." : reply;
    assert.ok(text.includes(JSON.stringify(expected)));
    assert.equal(saved.at(-1).parts[0].text, expected);
    assert.equal(saved[0].parts[0].text, "前の会話");
    assert.equal(saved.at(-2).metadata.locale, "en");
    assert.equal(saved.at(-1).metadata.locale, "en");
  } else {
    assert.equal(saved, undefined);
    assert.ok(!reply || !text.includes(JSON.stringify(reply)));
    assert.match(text, /Please try again/);
  }
}
reading = {
  locale: "en", hitokoto: "A familiar pattern.",
  sections: Object.entries(READING_TITLES.en).map(([id, title]) => ({
    id, title, subline: "", body: "Take a moment to reflect.",
  })),
};
assert.match(await prompt.buildHoshiyomiInstructions("test", "en"), /A familiar pattern/);
reading.sections[0].body = "日本語です。";
assert.doesNotMatch(await prompt.buildHoshiyomiInstructions("test", "en"), /A familiar pattern|日本語/);
console.log("PASS Alice English context, stream, history preservation and credit settlement");
