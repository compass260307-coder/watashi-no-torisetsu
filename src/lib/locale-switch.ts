import { localePath, splitLocalePath, type Locale } from "../i18n/config";

export type SiteLocale = "ja" | "ko";
export type SwitchLocale = Locale;

const shared = new Set([
  "/about", "/diagnosis", "/terms", "/privacy", "/legal/commerce",
  "/login", "/login/confirm", "/auth/error", "/result", "/purchase-complete",
  "/tako", "/aisho", "/types", "/articles", "/unmei", "/hoshiyomi", "/tarot",
]);

// 未知のパスや任意のトークンを他言語の URL に転送しない。
const dynamic = [
  /^\/(?:me|tako|share|friend|evaluate\/(?:sent|result))\/[A-Za-z0-9_-]+$/,
  /^\/tako\/[A-Za-z0-9_-]+\/friend\/[A-Za-z0-9_-]+$/,
  /^\/preview\/[a-z-]+__[NR]$/,
  /^\/articles\/[a-z0-9-]+$/,
  /^\/tarot\/(?:one|three|yes-no)$/,
];

export function localeSwitchPath(
  pathname: string,
  targetLocale: SwitchLocale,
  storedOwnerToken: string | null = null,
  currentSearch = "",
): string {
  const { locale, path } = splitLocalePath(pathname.replace(/\/+$/, "") || "/");
  const search = currentSearch.replace(/^\?/, "");
  const finish = (route: string) => localePath(targetLocale, route) + (search ? "?" + search : "");

  if (shared.has(path) || dynamic.some(pattern => pattern.test(path))) return finish(path);
  if (path === "/friend" && locale !== "ja") return finish("/tako");
  if ((path === "/result-upgrade" || path === "/result-upgrade/reading") &&
      (locale === "ja" || locale === "ko")) {
    return finish(targetLocale === "ja" || targetLocale === "ko" ? path : "/");
  }
  // 結果ページでは URL 上のトークンが優先。トップでは端末の保存値を使う。
  if (storedOwnerToken && /^[A-Za-z0-9_-]{8,128}$/.test(storedOwnerToken)) {
    return finish(`/me/${storedOwnerToken}`);
  }
  return finish("/");
}
