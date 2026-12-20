// Run against next dev on port 3447 with local dummy credentials. Requires pdftotext.
// Only the local preview route accepts these synthetic type IDs. Never follow redirects.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { EN_RESULT_TYPES } from "../src/i18n/en/result.ts";
import { sceneStories } from "../src/i18n/en/scene-stories.ts";

function normalize(text) {
  return text.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]/g, "");
}

async function checkReport(id) {
  const url = new URL("http://127.0.0.1:3447/en/report/preview/pdf");
  url.searchParams.set("previewType", id);
  const response = await fetch(url, { redirect: "error" });
  assert.equal(response.status, 200, id);
  assert.match(response.headers.get("content-type") ?? "", /^application\/pdf/, id);
  const text = execFileSync("pdftotext", ["-raw", "-", "-"], {
    input: Buffer.from(await response.arrayBuffer()),
    encoding: "utf8",
  });
  // Poppler terminates every page, including a blank final page, with a form feed.
  const pages = text.replace(/\f$/, "").split("\f").map(normalize);
  assert.ok(pages.length >= 16, `${id}: fewer than 16 pages`);
  pages.forEach((page, i) => assert.ok(page, `${id}: blank page ${i + 1}`));
  assert.ok(pages.at(-1).includes("mypersonalitymanual"), `${id}: missing closing page`);
  const body = pages.join("");
  assert.ok(body.includes(normalize(EN_RESULT_TYPES[id].oneLiner)), `${id}: missing profile`);
  for (const [scene, story] of Object.entries(sceneStories[id])) {
    assert.ok(body.includes(normalize(story)), `${id}: missing or incomplete ${scene}`);
  }
  console.log(id, pages.length, "pages");
}

const pending = Object.keys(EN_RESULT_TYPES);
assert.equal(pending.length, 32);
async function run() {
  while (pending.length) await checkReport(pending.shift());
}
await Promise.all([run(), run()]);
