// 縦書きは座標順でなく PDF の描画順で読む。公開用の静的ディレクトリには置かない。
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const dir = resolve(import.meta.dirname, "../private/self-report-stories");
const catalog = resolve(dir, "../i18n-stories");
const files = () => readdirSync(dir).filter(file => file.endsWith(".pdf")).sort();
const digest = file => createHash("sha256").update(readFileSync(resolve(dir, file))).digest("hex");
export function checkStories() {
  const manifest = JSON.parse(readFileSync(resolve(catalog, "sources.json"), "utf8"));
  const copy = JSON.parse(readFileSync(resolve(catalog, "ja.json"), "utf8"));
  const keys = [];
  for (const file of files()) {
    if (manifest[file]?.sha256 !== digest(file)) throw Error("Story PDF changed: " + file);
    keys.push(...manifest[file].keys);
  }
  if (Object.keys(manifest).length !== files().length || !keys.length ||
      new Set(keys).size !== keys.length || keys.length !== Object.keys(copy).length ||
      keys.some(key => !copy[key]?.endsWith(key.split(".p").at(-1).padStart(2, "0")))) {
    throw Error("Missing story pages");
  }
  return keys.length;
}
if (process.argv[1] === import.meta.filename) {
  const copy = {}, manifest = {};
  for (const file of files()) {
    const pages = execFileSync("pdftotext", ["-raw", resolve(dir, file), "-"], { encoding: "utf8" }).split("\f");
    const keys = [];
    pages.forEach((page, i) => {
      const value = page.replace(/[\r\n]/g, "").trim();
      if (!value) return;
      const key = file.replace("-vertical-story.pdf", "") + ".p" + (i + 1);
      if (value.includes("�")) throw Error("Invalid text: " + key);
      keys.push(key);
      copy[key] = value;
    });
    if (!keys.length) throw Error("No text: " + file);
    manifest[file] = { sha256: digest(file), keys };
  }
  mkdirSync(catalog, { recursive: true });
  for (const [file, data] of Object.entries({ ja: copy, sources: manifest, revisions: {} })) {
    writeFileSync(resolve(catalog, file + ".json"), JSON.stringify(data, null, 2) + "\n", {flag:"wx"});
  }
  console.log(files().length, "PDFs,", checkStories(), "text pages");
}
