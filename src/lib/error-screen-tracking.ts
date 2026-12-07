// エラー画面が出た回数の記録 (event_name = "error_screen_shown")。
//
// 何を残すか:
// - kind: どの画面か
// - page: URL の最初の区切りだけ ("/me" "/tako" "/diagnosis" など)。結果ページの URL には本人だけが
//   知る鍵が入っているので、URL 全体は残さない
// - そのほか、画面ごとの補足 (chunk / digest / error_name / has_result)
// - JS エラーの画面では、エラー文 (error_message) と出た場所 (error_where) も残す。どちらも
//   safeErrorMessage / errorWhere で削ってから送る: URL・メールアドレス・鍵のような長い英数字・
//   長い数字・引用符の中の長い文字列 (入力内容が混ざるおそれがある部分) を置き換え、160字で切る
//
// 送り方は trackViaApi (lib/track.ts の説明を参照)。件数の少ない記録なので、1件ずつ API へ送る。

import { trackViaApi } from "@/lib/track";

export type ErrorScreenKind =
  | "error" // 通常のエラー画面 (app/error.tsx)
  | "global_error" // 最上位のエラー画面 (app/global-error.tsx)
  | "not_found" // 404
  | "result_not_found" // 結果ページ・友達診断ページの URL で該当する結果が無い
  | "purchase_unverified" // 購入を確認できなかった (/purchase-complete)
  | "paid_unlock_timeout"; // 購入後、約60秒たっても反映されなかった

const LOCALES = new Set(["ko", "en", "id"]);

/** URL の最初の区切りだけを返す (言語の区切りは飛ばす)。例: /ko/me/xxxx → "/me"、/ → "/"。 */
export function pageGroup(pathname: string): string {
  const parts = pathname.split("/").filter(Boolean);
  const first = LOCALES.has(parts[0] ?? "") ? parts[1] : parts[0];
  if (!first) return "/";
  // 想定外に長い・記号の多い区切り (でたらめな URL) は、そのまま残さない。
  return /^[a-z0-9-]{1,30}$/.test(first) ? `/${first}` : "/other";
}

export function reportErrorScreen(
  kind: ErrorScreenKind,
  extra: Record<string, string | number | boolean | null> = {},
) {
  try {
    trackViaApi("error_screen_shown", {
      kind,
      page: pageGroup(window.location.pathname),
      ...extra,
    });
  } catch {
    // 記録の失敗で画面を止めない
  }
}

const MAX_ERROR_TEXT = 160;

/** エラー文から、本人を特定できる・入力内容が混ざるおそれのある部分を置き換えて短くする。 */
export function safeErrorMessage(message: unknown): string | null {
  if (typeof message !== "string") return null;
  const text = message
    .replace(/\s+/g, " ")
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi, "[url]")
    .replace(/[^\s@"'`]+@[^\s@"'`]+\.[A-Za-z]{2,}/g, "[email]")
    .replace(/"[^"]{21,}"/g, '"[text]"')
    .replace(/`[^`]{21,}`/g, "`[text]`")
    .replace(/[A-Za-z0-9_-]{16,}/g, "[id]")
    .replace(/\d{6,}/g, "[n]")
    .trim();
  if (!text) return null;
  return text.length > MAX_ERROR_TEXT ? `${text.slice(0, MAX_ERROR_TEXT - 3)}...` : text;
}

/**
 * スタックの一番上の場所を「ファイル名:行:列」で返す (例: "1hg3bo4u36lcl.js:1:2345")。
 * パスやクエリは落とし、ファイル名だけを残す。
 */
export function errorWhere(stack: unknown): string | null {
  if (typeof stack !== "string") return null;
  for (const line of stack.split("\n")) {
    const match = /([^/\s()?#]+\.(?:js|mjs|ts|tsx))(?:[?#][^\s:()]*)?:(\d+):(\d+)/.exec(line);
    if (match) return `${match[1].slice(0, 80)}:${match[2]}:${match[3]}`;
  }
  return null;
}

/** JS エラーの画面 (app/error.tsx・app/global-error.tsx) で送る補足。 */
export function errorScreenDetails(
  error: Error & { digest?: string },
  chunk: boolean,
): Record<string, string | number | boolean | null> {
  return {
    chunk,
    error_name: (error.name || "Error").slice(0, 60),
    digest: error.digest ? error.digest.slice(0, 60) : null,
    error_message: safeErrorMessage(error.message),
    error_where: errorWhere(error.stack),
  };
}
