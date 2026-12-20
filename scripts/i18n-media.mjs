// ファイル名が一致する既存の言語別素材だけを関連付ける。画像内の文字は判定しない。
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";

const dir = resolve(import.meta.dirname, "../public");
const index = resolve(import.meta.dirname, "../src/i18n/catalog/media.json");
function inventory() {
  const paths = readdirSync(dir, {recursive:true}).filter(p => /\.(png|jpe?g|webp|gif|avif|mp4|webm)$/i.test(p)).sort();
  const known = new Set(paths);
  const entries = {};
  for (const path of paths) {
    const match = path.match(/^(og-characters\/|paywall-peek\/)(ko|en|id)[/-](.+)$/);
    const lang = match?.[2] ?? (path === "ogp-ko-v2.jpg" ? "ko" : undefined);
    const base = match && match[1] + match[3];
    const source = base && known.has(base) ? base : path;
    const key = "/" + source;
    entries[key] ??= {};
    entries[key][lang ?? "default"] = {
      path: "/" + path,
      sha256: createHash("sha256").update(readFileSync(resolve(dir,path))).digest("hex"),
    };
  }
  return entries;
}
export function checkMedia() {
  const assets = inventory();
  if (!isDeepStrictEqual(assets, JSON.parse(readFileSync(index,"utf8")))) {
    throw Error("Media changed. Review the assets and run node scripts/i18n-media.mjs capture.");
  }
  return Object.values(assets).reduce((sum, item) => sum + Object.keys(item).length, 0);
}
if (process.argv[1] === import.meta.filename) {
  if (process.argv[2] === "capture") writeFileSync(index, JSON.stringify(inventory(),null,2) + "\n");
  console.log(checkMedia(), "media files");
}
