// コード内に残すリテラルは辞書のコンパイル結果。実行時に全ページの辞書は読み込まない。
import ts from "typescript";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";

const src = resolve(import.meta.dirname, "../src");
export const root = resolve(src, "i18n/catalog/content");
const sources = resolve(root, "sources.json");
const read = file => JSON.parse(readFileSync(file, "utf8"));
const save = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
const digest = data => createHash("sha256").update(JSON.stringify(data)).digest("hex");
const locales = ["ja","ko","en","id"];
const fileFor = lang => resolve(root, lang === "ja" ? "ja.json" : "original-" + lang + ".json");
const japanese = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u;

function sourceFiles() {
  return readdirSync(src, { recursive:true }).filter(file =>
    /\.(tsx?|[cm]?jsx?|json)$/.test(file) && !file.endsWith(".d.ts") &&
    file !== "lib/internal-utm.ts" && // 社内管理画面とそのAPIでのみ使用
    !/^(i18n\/catalog\/|generated\/|(?:app|components)\/(?:api\/)?(?:internal|dev|preview)\/)/.test(file)
  ).sort();
}

function localeFor(file) {
  return file.match(/(?:^|\/)(ko|en|id)\//)?.[1] ??
    file.match(/(?:\/|-)(ko|en|id)(?:-labels)?\.tsx?$/)?.[1] ?? "ja";
}

// Shared components often select a language inside an expression rather than by directory.
function branchLocale(node) {
  for (let child = node; child.parent; child = child.parent) {
    const p = child.parent;
    if (ts.isPropertyAssignment(p) && locales.includes(p.name.text) && ts.isObjectLiteralExpression(p.parent)
        && p.parent.properties.some(prop => prop.name?.text === "ja")) return p.name.text;
    const condition = ts.isConditionalExpression(p) && p.whenTrue === child ? p.condition :
      ts.isIfStatement(p) && p.thenStatement === child ? p.expression :
      ts.isBinaryExpression(p) && p.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken &&
        p.right === child ? p.left : undefined;
    if (!condition) continue;
    const value = condition.getText();
    const match = value.match(/^(?:[\w.]+)\s*===?\s*["'](ja|ko|en|id)["']$/);
    if (match) return match[1];
    if (/^isEnglish$/.test(value)) return "en";
    if (/^isIndonesian$/.test(value)) return "id";
    if (/^isKorean$/.test(value)) return "ko";
  }
}

function ignored(node) {
  const p = node.parent;
  return p.name === node || ts.isLiteralTypeNode(p) || ts.isImportDeclaration(p) ||
    ts.isExportDeclaration(p) || ts.isCaseClause(p) || ts.isElementAccessExpression(p) ||
    ts.isComputedPropertyName(p) || (ts.isBinaryExpression(p) &&
      ["===", "!==", "==", "!="].includes(p.operatorToken.getText())) ||
    (ts.isCallExpression(p) && /^(?:console\.|require$|import$)/.test(p.expression.getText()));
}

function pathOf(node) {
  const parts = [];
  for (let p = node.parent; p; p = p.parent) {
    if ((ts.isVariableDeclaration(p) || ts.isFunctionDeclaration(p) ||
        ts.isPropertyAssignment(p) || ts.isJsxAttribute(p)) && p.name) {
      parts.unshift(p.name.text ?? "value");
    }
  }
  return parts.join(".") || "text";
}

export function scan(file, code) {
  const tree = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true);
  if (tree.parseDiagnostics.length) throw Error("Cannot parse " + file);
  const base = localeFor(file);
  const entries = [], counts = new Map();
  function visit(node) {
    // The recovery script is embedded as raw JavaScript. Extract its strings, never the script.
    if (file === "lib/static-asset-recovery.mjs" && ts.isNoSubstitutionTemplateLiteral(node) &&
        ts.isTaggedTemplateExpression(node.parent)) {
      const offset = node.getStart(tree) + 1;
      for (const child of scan(file + ".js", code.slice(offset, node.end - 1))) {
        entries.push({ ...child, key: child.key.replace(file + ".js#", file + "#"),
          start: child.start + offset, end: child.end + offset,
          render(next) {
            if (next.includes("`") || next.includes("${")) throw Error("Unsafe raw script");
            return child.render(next);
          } });
      }
      return;
    }
    const jsx = ts.isJsxText(node);
    const template = ts.isTemplateExpression(node);
    if ((jsx || ts.isStringLiteralLike(node) || template) && !ignored(node)) {
      const spans = template ? node.templateSpans : [];
      const value = template ? node.head.text + spans.map((s,i) => "{arg" + i + "}" + s.literal.text).join("") : node.text;
      const name = pathOf(node);
      const lang = japanese.test(value) ? "ja" : /[가-힣]/.test(value) ? "ko" :
        branchLocale(node) ?? base;
      const label = jsx || (ts.isJsxAttribute(node.parent) && /^(alt|title|placeholder|aria-label)$/.test(node.parent.name.getText()));
      const translated = lang !== "ja" && /[a-zA-Z가-힣]/.test(value.replace(/\{arg\d+\}/g, "")) &&
        !/^(?:https?:|\/|use (?:client|server)$|@|#)/.test(value) &&
        !(ts.isJsxAttribute(node.parent) && !/^(alt|title|placeholder|aria-label)$/.test(node.parent.name.getText())) &&
        !/\.(className|href|src|id|slug|value|key|locale|url|couponId|priceId|productId)$/.test(name);
      if (japanese.test(value) || translated || (label && /[A-Za-z]/.test(value))) {
        const prefix = file + "#" + name;
        const index = (counts.get(prefix) ?? 0) + 1;
        counts.set(prefix, index);
        const key = prefix + ":" + index;
        const start = jsx ? node.pos : node.getStart(tree);
        const end = node.end;
        const attr = ts.isJsxAttribute(node.parent);
        const text = jsx ? value.trim() : value;
        entries.push({ lang, key, text, start, end, render(next, expression) {
          if (typeof next !== "string" || !next.trim()) throw Error("Empty: " + key);
          if (next === text) return code.slice(start, end);
          if (ts.isTaggedTemplateExpression(node.parent)) throw Error("Tagged template: " + key);
          if (jsx || attr) {
            if (/[<>{}]/.test(next) || (attr && /["']/.test(next))) throw Error("Unsafe JSX: " + key);
            return jsx ? value.replace(text, () => next) : code[start] + next + code[start];
          }
          if (!template) return JSON.stringify(next);
          const chunks = next.split(/\{arg(\d+)\}/);
          if (chunks.length !== spans.length * 2 + 1) throw Error("Placeholder count: " + key);
          return "`" + chunks.map((part,i) => {
            if (i % 2 === 0) return part.replaceAll("\\", "\\\\").replaceAll("`", "\\`").replaceAll("${", "\\${");
            if (Number(part) !== (i - 1) / 2) throw Error("Expression order: " + key);
            return "${" + expression(spans[Number(part)].expression) + "}";
          }).join("") + "`";
        }});
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  return entries;
}

export function compile(file, code, entries, lookup) {
  // Nested messages can occur in conditional expressions inside a template.
  const edits = entries.filter(e => lookup(e) !== e.text);
  function renderRange(start, end) {
    let result = "", offset = start;
    for (const e of edits) {
      if (e.start < offset || e.end > end) continue;
      result += code.slice(offset, e.start) + e.render(lookup(e), expr => renderRange(expr.getStart(), expr.end));
      offset = e.end;
    }
    return result + code.slice(offset, end);
  }
  const result = renderRange(0, code.length);
  if (result !== code) {
    const after = scan(file, result);
    if (!isDeepStrictEqual(after.map(e => [e.lang,e.key,e.text]), entries.map(e => [e.lang,e.key,lookup(e)]))) {
      throw Error("Content round trip failed: " + file);
    }
  }
  return result;
}

function collect() {
  const data = Object.fromEntries(locales.map(lang => [lang, {}]));
  const files = [];
  for (const file of sourceFiles()) {
    const code = readFileSync(resolve(src, file), "utf8");
    const entries = scan(file, code);
    if (!entries.length) continue;
    for (const e of entries) data[e.lang][e.key] = e.text;
    files.push({file,code,entries});
  }
  return { data, files };
}

export function content(mode = "check") {
  const { data, files } = collect();
  const baseline = existsSync(sources) ? read(sources) : {};
  const copies = {};
  for (const lang of locales) {
    const path = fileFor(lang);
    copies[lang] = existsSync(path) ? read(path) : {};
    if (isDeepStrictEqual(data[lang], copies[lang])) continue;
    if (mode === "capture" && (!existsSync(path) || baseline[lang] === digest(copies[lang]))) continue;
    if (mode === "sync" && baseline[lang] === digest(data[lang]) &&
      isDeepStrictEqual(Object.keys(data[lang]).sort(), Object.keys(copies[lang]).sort())) continue;
    const diff = [...new Set([...Object.keys(data[lang]), ...Object.keys(copies[lang])])].find(k => data[lang][k] !== copies[lang][k]);
    throw Error("Content mismatch: " + diff + ". Review changes before capture (source → catalog) or sync (catalog → source).");
  }
  if (mode === "sync") {
    // Validate every edit before touching a source file.
    for (const lang of locales) {
      for (const [key, value] of Object.entries(copies[lang])) {
        if (value === data[lang][key]) continue;
        const tokens = str => str.match(/\{[\w.]+\}|<[^>]+>/g) ?? [];
        if (typeof value !== "string" || !isDeepStrictEqual(tokens(value), tokens(data[lang][key]))) {
          throw Error("Changed markup or variables: " + key);
        }
      }
    }
    const output = files.map(({file, code, entries}) => ({
      file, code, result: compile(file, code, entries, e => copies[e.lang][e.key]),
    }));
    for (const {file, code, result} of output) {
      if (result !== code) writeFileSync(resolve(src, file), result);
    }
  }
  if (mode === "capture" || mode === "sync") {
    mkdirSync(root, {recursive:true});
    if (mode === "capture") {
      for (const lang of locales) save(fileFor(lang), data[lang]);
      if (!existsSync(resolve(root, "revisions.json"))) save(resolve(root, "revisions.json"), {});
    }
    save(sources, Object.fromEntries(locales.map(lang => [lang, digest(mode === "sync" ? copies[lang] : data[lang])])));
  }
  return {files:files.length, ...Object.fromEntries(locales.map(lang => [lang,Object.keys(data[lang]).length]))};
}
if (process.argv[1] === import.meta.filename) {
  const mode = process.argv[2] ?? "check";
  if (!["check","capture","sync"].includes(mode)) throw Error("Expected check | capture | sync");
  console.log(content(mode));
  if (mode !== "check") content("check");
}
