// 公開済みの言語だけを登録する。翻訳作業中の言語は含めない。
type LocaleInfo = { name: string; tag: string; direction: "ltr" | "rtl" };
const serviceLocales = {
  ja: { name: "日本語", tag: "ja-JP", direction: "ltr" },
  ko: { name: "한국어", tag: "ko-KR", direction: "ltr" },
  en: { name: "English", tag: "en-US", direction: "ltr" },
  id: { name: "Bahasa Indonesia", tag: "id-ID", direction: "ltr" },
} as const satisfies Record<string, LocaleInfo>;

export type ServiceLocale = keyof typeof serviceLocales;
const additional = {} as const satisfies Record<string, LocaleInfo>;

export const LOCALES = { ...serviceLocales, ...additional } as const;

export type Locale = keyof typeof LOCALES;
export const DEFAULT_LOCALE = "ja";
export const SUPPORTED_LOCALES = Object.keys(LOCALES) as Locale[];
export const LOCALE_LABELS = Object.fromEntries(
  SUPPORTED_LOCALES.map(locale => [locale, LOCALES[locale].name]),
) as Record<Locale, string>;

export function isServiceLocale(value: Locale): value is ServiceLocale {
  return Object.hasOwn(serviceLocales, value);
}

export function isLocale(value: string): value is Locale {
  return Object.hasOwn(LOCALES, value);
}

export function localePath(locale: Locale, pathname = "/"): string {
  const normalized = pathname.startsWith("/") ? pathname : `/${pathname}`;
  if (locale === DEFAULT_LOCALE) return normalized;
  return normalized === "/" ? `/${locale}` : `/${locale}${normalized}`;
}

export function splitLocalePath(pathname: string): { locale: Locale; path: string } {
  const segment = pathname.split("/")[1];
  if (!isLocale(segment) || segment === DEFAULT_LOCALE) {
    return { locale: DEFAULT_LOCALE, path: pathname };
  }
  return { locale: segment, path: pathname.slice(segment.length + 1) || "/" };
}
