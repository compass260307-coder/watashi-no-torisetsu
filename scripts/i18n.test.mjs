import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { apply, checkCatalogs, plan, translate, validate } from "./i18n.mjs";
import { settings, sets, friends, friendCopy, v2 } from "./verify-question-data.mjs";
import { localeSwitchPath } from "./verify-parity-data.mjs";
import { isLocale, LOCALES, localePath, splitLocalePath, SUPPORTED_LOCALES } from "../src/i18n/config.ts";

test("released translations are current", () => checkCatalogs());

test("registered paths and language tags are unambiguous", () => {
  assert.equal(new Set(Object.values(LOCALES).map(l => l.tag)).size, SUPPORTED_LOCALES.length);
  for (const lang of SUPPORTED_LOCALES) {
    assert.ok(isLocale(lang));
    assert.equal(Intl.getCanonicalLocales(LOCALES[lang].tag)[0], LOCALES[lang].tag);
    for (const path of ["/", "/articles", "/diagnosis"]) {
      assert.deepEqual(splitLocalePath(localePath(lang, path)), { locale: lang, path });
    }
  }
  for (const key of ["constructor", "__proto__", "toString", "ja-JP", ""]) assert.equal(isLocale(key), false);
});

test("switching language preserves authorized routes, query and owner precedence", () => {
  const routes = [
    "/about", "/diagnosis", "/terms", "/privacy", "/legal/commerce", "/login", "/login/confirm",
    "/auth/error", "/result", "/purchase-complete", "/tako", "/aisho", "/types", "/articles",
    "/unmei", "/hoshiyomi", "/tarot", "/me/urlToken", "/tako/urlToken", "/share/code",
    "/tako/urlToken/friend/abc", "/preview/sample-lion__N", "/articles/example-1",
    "/tarot/yes-no", "/friend/invite", "/evaluate/sent/id", "/evaluate/result/id",
  ];
  for (const from of ["", "/en", "/ko", "/id"]) {
    for (const to of ["ja", "ko", "en", "id"]) {
      const prefix = to === "ja" ? "" : "/" + to;
      for (const path of routes) {
        assert.equal(localeSwitchPath(from + path + "/", to, "savedToken", "?a=1"), prefix + path + "?a=1");
      }
      assert.equal(localeSwitchPath(from || "/", to, "savedToken"), prefix + "/me/savedToken");
      assert.equal(localeSwitchPath(from + "/me/not%2Fsafe", to), prefix || "/");
    }
  }
  assert.equal(localeSwitchPath("/ko/result-upgrade/reading", "en"), "/en");
  assert.equal(localeSwitchPath("/result-upgrade", "ko"), "/ko/result-upgrade");
  assert.equal(localeSwitchPath("/friend", "ko"), "/ko");
  assert.equal(localeSwitchPath("/en/friend", "ko"), "/ko/tako");
});

test("a fifth language can be drafted, reviewed, updated incrementally and pruned offline", async t => {
  const dir = mkdtempSync(join(tmpdir(), "catalog-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const save = (name, value) => writeFileSync(join(dir, name + ".json"), JSON.stringify(value));
  save("ja", { title: "記事", invite: "{name}さん" });
  save("revisions", {});
  const draft = plan("fr", dir);
  const request = async (url, options) => {
    assert.equal(new URL(url).hostname, "translate.googleapis.com");
    const body = JSON.parse(options.body);
    assert.equal(body.targetLanguageCode, "fr");
    assert.deepEqual(body.contents, ["記事", "{name}さん"]);
    return Response.json({ translations: [{translatedText:"Articles"}, {translatedText:"Bonjour {name}"}] });
  };
  const credentials = { project: "offline", token: "offline" };
  const result = await translate(draft, request, credentials);
  assert.throws(() => apply("en", result, dir), /Stale/);
  apply("fr", result, dir);
  assert.deepEqual(plan("fr", dir).changes, {});
  save("ja", { title: "記事一覧", invite: "{name}さん" });
  assert.throws(() => apply("fr", result, dir), /Stale/);
  const update = plan("fr", dir);
  assert.deepEqual(update.changes, {title:"記事一覧"});
  apply("fr", {...update, translations:{title:"Tous les articles"}}, dir);
  assert.equal(JSON.parse(readFileSync(join(dir, "fr.json"))).invite, "Bonjour {name}");
  save("ja", {title:"記事一覧"});
  const prune = plan("fr", dir);
  assert.deepEqual(prune.removed, ["invite"]);
  apply("fr", {...prune, translations:{}}, dir);
  assert.deepEqual(JSON.parse(readFileSync(join(dir, "fr.json"))), {title:"Tous les articles"});
  await assert.rejects(translate(draft, async () => Response.json({translations:[]}), credentials), /Incomplete/);
  await assert.rejects(translate(draft, async () => new Response("", {status:429}), credentials), /429/);
  assert.throws(() => plan("../fr", dir));
  assert.throws(() => plan("ja", dir));
});

test("missing keys, extra keys, blank translations and placeholder changes are rejected", () => {
  for (const bad of [{}, {title:" "}, {title:"Hello"}, {title:"{name}{name}"}, {title:"{name}", extra:"x"}]) {
    assert.throws(() => validate({title:"{name}さん"}, bad));
  }
});

test("every self questionnaire matches the server scoring map for its own revision", () => {
  const signature = questions => questions.map(({ id, facetId, dimension, reversed }) =>
    [id, facetId, dimension, reversed]);
  for (const [lang, config] of Object.entries(settings)) {
    assert.equal(config.locale, lang);
    const variants = config.questionSet?.sets ?? { v1: config.questions };
    assert.deepEqual(config.questions, variants[["ja", "ko", "en"].includes(lang) ? "v2" : "v1"]);
    for (const [version, questions] of Object.entries(variants)) {
      const server = sets.resolveQuestionSet(version, lang, config.questionSet?.revision);
      assert.equal(server.id, version);
      assert.equal(questions.length, 50);
      assert.equal(new Set(questions.map(q => q.text)).size, 50);
      questions.forEach((q, i) => {
        assert.equal(q.id, i + 1);
        assert.ok(q.text.trim());
      });
      assert.deepEqual(signature(questions), signature(server.questions));
    }
  }
  assert.equal(settings.en.questionSet.revision, 4);
  assert.deepEqual(signature(settings.en.questions), signature(settings.ja.questions));
  assert.deepEqual(settings.en.copy.likertOptions, friendCopy.FRIEND_COPY.en.scaleOptions);
  const english = JSON.parse(readFileSync(new URL("../src/i18n/catalog/self-v2/en.json", import.meta.url)));
  assert.equal(settings.en.questions[0].text, english.q26);
  assert.equal(settings.en.questions[49].text, english.q6);
  for (let start = 0; start < 50; start += 10) {
    const page = settings.en.questions.slice(start, start + 10);
    assert.equal(new Set(page.map(q => q.facetId)).size, 10);
  }
  const source = JSON.parse(readFileSync(new URL("../src/i18n/catalog/self-v2/ja.json", import.meta.url)));
  assert.deepEqual(v2.localizeQuestionsV2(source, v2.QUESTIONS_V2_REVISION), settings.ja.questions);
});

test("friend questions use the correct language and name for all three pages", () => {
  const pages = [friends.FRIEND_QUESTIONS_V2_PAGE_1, friends.FRIEND_QUESTIONS_V2_PAGE_2, friends.FRIEND_QUESTIONS_V2_PAGE_3];
  assert.deepEqual(pages.map(page => page.length), [10, 10, 10]);
  for (const lang of Object.keys(settings)) {
    const texts = JSON.parse(readFileSync(new URL(`../src/i18n/catalog/friend-v2/${lang}.json`, import.meta.url)));
    pages.flat().forEach((q, i) => {
      assert.equal(q.id, i + 1);
      const template = texts["q" + q.id];
      if (lang === "ja") assert.equal(q.text, template);
      assert.equal(friendCopy.friendQuestionText(lang, q, "Mika"), template.replace("{name}", "Mika"));
      const anonymous = friendCopy.friendQuestionText(lang, q, friendCopy.FRIEND_COPY[lang].friend);
      assert.ok(!anonymous.includes("{name}"));
      if (lang === "en") {
        assert.match(anonymous, /^[A-Z]/);
        assert.equal(friendCopy.friendQuestionText(lang, q, "A$&B"), template.replace("{name}", () => "A$&B"));
      }
      if (lang === "ko") assert.ok(anonymous.includes("초대한 친구") && !anonymous.includes("친구님"));
    });
  }
});

test("all source catalogs compile in memory, including nested messages and JSX", async () => {
  const { scan, compile, root } = await import("./i18n-content.mjs");
  const files = new Set();
  const suffix = {ja:"検証",ko:"검증",en:"Test",id:"Tes"};
  for (const lang of Object.keys(suffix)) {
    const name = lang === "ja" ? lang : "original-" + lang;
    const dict = JSON.parse(readFileSync(join(root, name + ".json")));
    for (const key of Object.keys(dict)) files.add(key.split("#")[0]);
  }
  for (const file of files) {
    const code = readFileSync(join(root, "../../..", file), "utf8");
    const entries = scan(file, code);
    assert.equal(compile(file, code, entries, e => e.text), code);
    assert.notEqual(compile(file, code, entries, e => e.text + suffix[e.lang]), code);
  }
  const code = 'const message = `こんにちは${name}さん`;';
  assert.throws(() => compile("test.ts", code, scan("test.ts", code), () => "こんにちは"), /Placeholder/);
});

test("long copy is batched, email markup is protected, and no API call is needed", async () => {
  const changes = { a:"あ".repeat(11000), b:"い".repeat(11000), c:'<a href="{arg0}">読む</a>' };
  let calls = 0;
  const result = await translate({locale:"fr",changes}, async (_, opts) => {
    calls++;
    const {contents} = JSON.parse(opts.body);
    assert.ok(contents.join("").length <= 20000);
    assert.ok(!contents.join("").includes("<a"));
    return Response.json({translations:contents.map(translatedText => ({translatedText}))});
  }, {project:"offline",token:"offline"});
  assert.equal(calls, 2);
  assert.deepEqual(result.translations, changes);
  assert.throws(() => validate({a:"<b>元</b>"},{a:"<i>訳</i>"}));
});
