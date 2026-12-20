// 原文の変更分を抽出し、訳案を作成する。公開用辞書の更新は apply のみ。
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { content, root as contentRoot } from "./i18n-content.mjs";
import { checkMedia } from "./i18n-media.mjs";
import { checkStories } from "./i18n-stories.mjs";
import { SUPPORTED_LOCALES } from "../src/i18n/config.ts";

const directory = resolve(import.meta.dirname, "../src/i18n/catalog");
// 版ごとに原文とレビュー履歴を分ける。韓国語の v2 は導入時の採点方向を維持する。
const catalogs = {
  content: { root: contentRoot, locales: ["ja"] },
  stories: { root: resolve(import.meta.dirname, "../private/i18n-stories"), locales: ["ja"] },
  ui: { root: directory, locales: SUPPORTED_LOCALES },
  "self-v1": { root: resolve(directory, "self-v1"), locales: ["ja", "ko", "en", "id"], count: 50 },
  "self-v2": { root: resolve(directory, "self-v2"), locales: ["ja", "en"], count: 50 },
  "self-v2-r1": { root: resolve(directory, "self-v2-r1"), locales: ["ja", "ko"], count: 50 },
  "friend-v2": { root: resolve(directory, "friend-v2"), locales: ["ja", "ko", "en", "id"], count: 30 },
};
const read = file => JSON.parse(readFileSync(file, "utf8"));
const hash = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const placeholders = value => value.match(/\{[\w.]+\}/g)?.sort().join() ?? "";
const tags = value => (value.match(/<\/?[a-zA-Z!][^>]*>/g) ?? []).join("\n");
const format = value => JSON.stringify(value, null, 2) + "\n";

export function validate(source, target) {
  if (!target || typeof target !== "object" || Array.isArray(target)) throw Error("Invalid dictionary");
  for (const key of new Set([...Object.keys(source), ...Object.keys(target)])) {
    const text = target[key];
    if (!Object.hasOwn(source, key) || typeof text !== "string" || !text.trim() ||
        placeholders(text) !== placeholders(source[key]) || tags(text) !== tags(source[key])) {
      throw Error("Missing, extra or invalid translation: " + key);
    }
  }
}

export function plan(locale, root = directory) {
  if (!/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/.test(locale) || locale === "ja") throw Error("Invalid target locale");
  const source = read(resolve(root, "ja.json"));
  validate(source, source);
  const file = resolve(root, locale + ".json");
  const target = existsSync(file) ? read(file) : {};
  const state = read(resolve(root, "revisions.json"))[locale] ?? {};
  const changes = Object.fromEntries(Object.entries(source).filter(([key, value]) =>
    !target[key] || state[key] !== hash(value)));
  const removed = Object.keys(target).filter(key => !Object.hasOwn(source, key));
  return { locale, revision: hash([source, target, state]), changes, removed };
}

export async function translate(draft, request = fetch, {
  project = process.env.GOOGLE_CLOUD_PROJECT,
  token = process.env.GOOGLE_OAUTH_ACCESS_TOKEN,
} = {}) {
  if (!project || !token || !/^[a-z0-9-]+$/.test(project)) throw Error("Google Cloud credentials are missing");
  const entries = Object.entries(draft.changes);
  const markup = new Map();
  for (const entry of entries) {
    const parts = [];
    entry[1] = entry[1].replace(/<\/?[a-zA-Z!][^>]*>/g, tag => "{markup" + (parts.push(tag) - 1) + "}");
    markup.set(entry[0], parts);
  }
  const translations = {};
  // 長文が続く記事や小説は文字数でも分割する。
  for (let i = 0; i < entries.length;) {
    const batch = [];
    let size = 0;
    while (i < entries.length && batch.length < 50) {
      const length = entries[i][1].length;
      if (length > 20000) throw Error("Text too long: " + entries[i][0]);
      if (size + length > 20000) break;
      size += length;
      batch.push(entries[i++]);
    }
    const response = await request(
      `https://translate.googleapis.com/v3/projects/${project}/locations/global:translateText`,
      {
        method: "POST",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceLanguageCode: "ja", targetLanguageCode: draft.locale,
          mimeType: "text/plain", contents: batch.map(([, value]) => value),
        }),
        signal: AbortSignal.timeout(60000),
      },
    );
    if (!response.ok) throw Error("Translation failed: HTTP " + response.status);
    const result = (await response.json()).translations;
    if (result?.length !== batch.length) throw Error("Incomplete translation batch");
    batch.forEach(([key], index) => {
      translations[key] = result[index].translatedText.replace(/\{markup(\d+)\}/g,
        (token, n) => markup.get(key)[n] ?? token);
    });
  }
  validate(draft.changes, translations);
  return { ...draft, translations };
}

export function apply(locale, draft, root = directory) {
  const current = plan(locale, root);
  if (draft.locale !== locale || draft.revision !== current.revision) throw Error("Stale draft or wrong language");
  validate(current.changes, draft.translations);
  const file = resolve(root, locale + ".json");
  const target = existsSync(file) ? read(file) : {};
  const source = read(resolve(root, "ja.json"));
  const merged = Object.fromEntries(Object.keys(source).map(key =>
    [key, draft.translations[key] ?? target[key]]));
  validate(source, merged);
  const revisions = resolve(root, "revisions.json");
  const state = read(revisions);
  state[locale] = Object.fromEntries(Object.entries(source).map(([key, value]) => [key, hash(value)]));
  for (const [path, data] of [[file, merged], [revisions, state]]) {
    const temp = path + "." + process.pid;
    writeFileSync(temp, format(data), { flag: "wx" });
    renameSync(temp, path);
  }
}

export function checkCatalogs() {
  const counts = { compiled: content(), storyPages: checkStories(), media: checkMedia() };
  for (const [name, { root, locales, count }] of Object.entries(catalogs)) {
    const source = read(resolve(root, "ja.json"));
    validate(source, source);
    if (count) {
      const keys = Array.from({ length: count }, (_, i) => "q" + (i + 1));
      if (Object.keys(source).length !== count || keys.some(key => !source[key])) {
        throw Error(name + ": invalid question IDs");
      }
      const expected = name === "friend-v2" ? "{name}" : "";
      if (keys.some(key => placeholders(source[key]) !== expected)) throw Error(name + ": invalid placeholder");
    }
    const targets = new Set([...locales, ...Object.keys(read(resolve(root, "revisions.json")))]);
    targets.delete("ja");
    for (const lang of targets) {
      const draft = plan(lang, root);
      validate(source, read(resolve(root, lang + ".json")));
      const keys = Object.keys(draft.changes);
      if (keys.length) throw Error(name + "/" + lang + " needs translation: " + keys.join(", "));
    }
    counts[name] = Object.keys(source).length * locales.length;
  }
  return counts;
}

async function main(args) {
  const name = args[0] === "--catalog" ? args.splice(0, 2)[1] : "ui";
  if (!Object.hasOwn(catalogs, name)) throw Error("Unknown catalog");
  const { root } = catalogs[name];
  const [command, locale, file] = args;
  if (command === "check") {
    console.log("Verified catalog entries:", checkCatalogs());
    return;
  }
  if (name === "content") content();
  if (name === "stories") checkStories();
  const draft = plan(locale, root);
  if (command === "plan") return console.log(format(draft));
  if (command === "apply" && file) return apply(locale, read(file), root);
  if (command === "translate" && file) {
    if (existsSync(file)) throw Error("Draft already exists");
    const result = await translate(draft);
    writeFileSync(file, format(result), { flag: "wx" });
    return;
  }
  throw Error("Expected check | plan LANG | translate LANG DRAFT | apply LANG DRAFT");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1; });
}
