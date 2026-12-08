import { readFileSync } from "node:fs";
import { ID_ARTICLES } from "../src/lib/articles-id.ts";
import { japaneseArticles } from "./verify-parity-data.mjs";

const failures = [];

// 回答の表示に関する告知の翻訳差分。本文が揃ったら、この検査も verify:offline に加える。
for (const [page, tag] of [["terms", "li"], ["privacy", "p"]]) {
  const count = prefix => {
    const source = readFileSync(`src/app/${prefix}${page}/page.tsx`, "utf8");
    return [...source.matchAll(new RegExp(`<${tag}(?:\\s|>)`, "g"))].length;
  };
  const japanese = count("");
  const indonesian = count("id/");
  if (japanese !== indonesian) {
    failures.push(`${page} <${tag}>: Japanese=${japanese}, Indonesian=${indonesian}`);
  }
}

function articleStructureSignatures(articles) {
  return new Map(articles.map(({ slug, lead, sections }) => [
    slug,
    [lead.length, sections.length, sections.map(({ paragraphs, list }) =>
      `${paragraphs.length}/${list?.length ?? 0}`).join(",")].join(":"),
  ]));
}

const jaArticleStructures = articleStructureSignatures(japaneseArticles);
const idArticleStructures = articleStructureSignatures(ID_ARTICLES);
for (const [slug, signature] of jaArticleStructures) {
  const translated = idArticleStructures.get(slug);
  if (translated !== signature) {
    failures.push(
      `article structure parity: ${slug} Japanese=${signature}, Indonesian=${translated ?? "missing"}`,
    );
  }
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else {
  console.log("Indonesian article and legal structures match Japanese.");
}
