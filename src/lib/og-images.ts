import type { Locale } from "@/i18n/config";

export const KO_DEFAULT_OG_IMAGE_PATH = "/ogp-ko-v2.jpg";

/** Keep localized cards separate so existing Japanese shares retain their artwork. */
export function characterShareOgImagePath(
  characterSlug: string,
  locale: Locale,
): string {
  if (locale === "en") return `/og-characters/en/${characterSlug}.jpg?v=20261220`;
  return locale === "ko"
    ? `/og-characters/ko/${characterSlug}.jpg?v=20260924`
    : `/og-characters/${characterSlug}.jpg?v=20260825`;
}
