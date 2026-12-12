import { registerHooks } from "node:module";
import { extname } from "node:path";

// アプリと同じ記事一覧を読み、登録された記事だけを比較する。Node では相対 import に拡張子が必要。
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(".") && !extname(specifier)) {
      return nextResolve(specifier + ".ts", context);
    }
    return nextResolve(specifier, context);
  },
});
let articles;
try {
  ({ ARTICLES: articles } = await import("../src/lib/articles.ts"));
} finally {
  hooks.deregister();
}
export const japaneseArticles = articles;

// 日本語の運営用画面と、日本語版だけで提供する壁紙・友達の回答詳細・友達の回答のお知らせメールの確認結果、
// 日本語の /about から案内する「診断の作り方」(/about/method, 2026-12-12)。
export function isJapaneseOnlyRoute(route) {
  return route === "/internal/numbers" || route.startsWith("/internal/numbers/") ||
    route === "/about/method" ||
    route === "/report/[token]/wallpaper" ||
    route === "/tako/[token]/friend/[perceptionId]/answers" ||
    route === "/friend-notify-email/verified";
}
