import { englishArticles, japaneseArticles, isJapaneseOnlyRoute } from "./verify-parity-data.mjs";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const failures = [];

function read(relativePath) {
  return fs.readFileSync(path.join(ROOT, relativePath), "utf8");
}

function walkPages(directory, route = "") {
  return fs
    .readdirSync(path.join(ROOT, directory), { withFileTypes: true })
    .flatMap((entry) => {
      const childDirectory = path.join(directory, entry.name);
      const childRoute = `${route}/${entry.name}`;
      if (entry.isDirectory()) return walkPages(childDirectory, childRoute);
      return entry.name === "page.tsx" ? [route || "/"] : [];
    });
}

function equalSets(label, japanese, english) {
  const japaneseOnly = [...japanese].filter((item) => !english.has(item)).sort();
  const englishOnly = [...english].filter((item) => !japanese.has(item)).sort();
  if (japaneseOnly.length || englishOnly.length) {
    failures.push(
      `${label}: Japanese-only [${japaneseOnly.join(", ") || "none"}], English-only [${englishOnly.join(", ") || "none"}]`,
    );
  }
}

function requireText(relativePath, expected, label) {
  if (!read(relativePath).includes(expected)) {
    failures.push(`${label}: ${relativePath} is missing ${JSON.stringify(expected)}`);
  }
}

function forbidText(relativePath, forbidden, label) {
  if (read(relativePath).includes(forbidden)) {
    failures.push(`${label}: ${relativePath} still contains ${JSON.stringify(forbidden)}`);
  }
}

const excludedRoutePrefixes = [
  "/result-upgrade",
  "/tarot/dev-preview",
  "/unmei/dev-preview",
  "/unmei/reading-preview",
];
const isComparableRoute = (route) =>
  !excludedRoutePrefixes.some(
    (prefix) => route === prefix || route.startsWith(`${prefix}/`),
  );

const japaneseRoutes = new Set(
  walkPages("src/app").filter(
    (route) =>
      !route.startsWith("/[lang]") &&
      !isJapaneseOnlyRoute(route) &&
      isComparableRoute(route) &&
      !["/api", "/dev", "/en", "/ko", "/id", "/line", "/liff"].some(
        (prefix) => route === prefix || route.startsWith(`${prefix}/`),
      ),
  ),
);
const englishRoutes = new Set(
  walkPages("src/app/en").filter(isComparableRoute),
);
equalSets("public route parity", japaneseRoutes, englishRoutes);

const japaneseArticleSlugs = new Set(
  japaneseArticles.map((article) => article.slug),
);
const englishArticleSlugs = new Set(englishArticles.map(article => article.slug));
if (englishArticles.length !== englishArticleSlugs.size) failures.push("Duplicate English article slug");
for (const article of englishArticles) {
  const original = japaneseArticles.find(a => a.slug === article.slug);
  const headings = new Set(article.sections.map(section => section.heading));
  if (headings.size !== article.sections.length || article.sections.length < original?.sections.length)
    failures.push(article.slug + ": duplicate headings or missing coverage");
  if (!article.lead.length || article.sections.some(section => !section.heading.trim() ||
      !section.paragraphs.length || section.paragraphs.some(p => !p.trim())))
    failures.push(article.slug + ": empty copy");
  const body = article.sections.flatMap(section => section.paragraphs).join(" ");
  if (/[ぁ-んァ-ン一-龥]|STATS_|\bundefined\b/.test(body)) failures.push(article.slug + ": untranslated text");
  const citations = [...body.matchAll(/([A-Z][\p{L}-]+)(?: and (?:colleagues|[A-Z][\p{L}-]+)| et al\.|, [A-Z][\p{L}-]+ and [A-Z][\p{L}-]+| & [A-Z][\p{L}-]+)?(?: \(|, )(\d{4})\)/gu)];
  if (!citations.length || citations.length !== (body.match(/\b(?:19|20)\d{2}\)/g) ?? []).length)
    failures.push(article.slug + ": missing or unreadable author-year citation");
  for (const [,author,year] of citations) {
    if (!original?.references?.some(ref => ref.startsWith(author + ",") && ref.includes("(" + year + ")")))
      failures.push(article.slug + ": missing reference for " + author + " " + year);
  }
}
equalSets("article parity", japaneseArticleSlugs, englishArticleSlugs);

// 日本語の /about は 2026-12-12 から日本語だけの AboutPageJa (メッセージ中心のページ)。
// 英語の /about は引き続き共通の AboutPageContent を使う。
requireText("src/app/about/page.tsx", "<AboutPageJa />", "about Japanese page");
requireText(
  "src/app/en/about/page.tsx",
  '<AboutPageContent locale="en" />',
  "about English shared component",
);

for (const [route, component] of [
  ["aisho", "AishoPage"],
  ["result", "ResultRedirect"],
  ["types", "TypesGalleryPage"],
]) {
  requireText(
    `src/app/${route}/page.tsx`,
    `<${component} locale="ja" />`,
    `${route} Japanese shared component`,
  );
  requireText(
    `src/app/en/${route}/page.tsx`,
    `<${component} locale="en" />`,
    `${route} English shared component`,
  );
}

for (const [file, locale, label] of [
  ["src/app/purchase-complete/page.tsx", "ja", "Japanese purchase fallback"],
  ["src/app/en/purchase-complete/page.tsx", "en", "English purchase fallback"],
]) {
  requireText(
    file,
    `<PurchaseUnverifiedView locale="${locale}" />`,
    label,
  );
}

requireText(
  "src/app/page.tsx",
  '<TopPage locale="ja" />',
  "Japanese home shell",
);
requireText(
  "src/components/en/EnTopPage.tsx",
  '<TopPage locale="en" />',
  "English home shell",
);
for (const component of [
  "TopHeader",
  "TopHero",
  "TopStats",
  "TopFooter",
]) {
  requireText(
    "src/components/top/TopPage.tsx",
    `<${component}`,
    `shared home ${component}`,
  );
}
forbidText(
  "src/components/top/TopPage.tsx",
  "TopSeoContent",
  "removed home information blocks",
);
requireText(
  "src/app/globals.css",
  '--font-noto-sans: "Noto Sans JP", "Noto Sans",',
  "Japanese Noto Sans JP font stack",
);
requireText(
  "src/app/globals.css",
  'html[lang="en"] {\n  --font-noto-sans: "Noto Sans", "Noto Sans JP",',
  "English Noto Sans font stack",
);

forbidText(
  "src/components/diagnosis/DiagnosisPageContent.tsx",
  'locale !== "en"',
  "English diagnosis share-band exclusion",
);
forbidText(
  "src/components/diagnosis/DiagnosisPageContent.tsx",
  "By viewing your result, you agree",
  "removed English diagnosis consent note",
);
requireText(
  "src/components/diagnosis/DiagnosisShareBand.tsx",
  "shareUrl && !isKo && !isEn",
  "English diagnosis share-band LINE exclusion",
);
requireText(
  "src/components/result/MeStickyHeader.tsx",
  "activeShareUrl && !isKo && !isEn",
  "English result share-dialog LINE exclusion",
);
requireText(
  "src/components/result/LockedInviteShare.tsx",
  "isKorean || isEnglish",
  "English friend-invite LINE exclusion",
);
forbidText(
  "src/app/api/diagnosis/route.ts",
  'postDiagnosisReportEmail && locale !== "en"',
  "English detailed-report email exclusion",
);
for (const locale of ["ja", "en"]) {
  const route = `src/app/${locale === "ja" ? "" : "en/"}diagnosis/page.tsx`;
  requireText(route, `@/components/diagnosis/${locale}/DiagnosisPage`, "locale-specific diagnosis entry");
  requireText(`src/components/diagnosis/${locale}/DiagnosisPage.tsx`, `settings={${locale.toUpperCase()}_DIAGNOSIS_SETTINGS}`, "shared diagnosis settings");
  requireText(`src/i18n/${locale}/diagnosis.ts`, "persistProgress: false", "diagnosis progress persistence");
}
forbidText(
  "src/components/result/MeResultPage.tsx",
  'cardMode={isEnglish ? "legacy" : undefined}',
  "English-only result paywall mode",
);
forbidText(
  "src/lib/email.ts",
  'locale === "en" ? "/en/tako"',
  "English friend email result-link mismatch",
);
requireText(
  "src/components/aisho/AishoPage.tsx",
  'href={`${localePrefix}/types`}',
  "localized compatibility fallback links",
);
requireText(
  "src/components/aisho/AishoPage.tsx",
  '"32タイプを見る"',
  "Japanese compatibility fallback CTA",
);
requireText(
  "src/components/aisho/AishoPage.tsx",
  '"Browse 32 personality types"',
  "English compatibility fallback CTA",
);

for (const [file, locale, label] of [
  ["src/app/friend/[inviteCode]/page.tsx", "ja", "Japanese friend invite"],
  ["src/app/en/friend/[inviteCode]/page.tsx", "en", "English friend invite"],
  ["src/app/share/[code]/page.tsx", "ja", "Japanese shared result"],
  ["src/app/en/share/[code]/page.tsx", "en", "English shared result"],
  [
    "src/app/tako/[token]/friend/[perceptionId]/page.tsx",
    "ja",
    "Japanese individual friend result",
  ],
  [
    "src/app/en/tako/[token]/friend/[perceptionId]/page.tsx",
    "en",
    "English individual friend result",
  ],
]) {
  requireText(file, `locale="${locale}"`, label);
}

for (const [file, component, label] of [
  ["src/app/login/page.tsx", '<LoginEntry locale="ja" params={await searchParams}', "Japanese login"],
  ["src/app/en/login/page.tsx", '<LoginEntry locale="en" params={await searchParams}', "English login"],
  ["src/app/auth/error/page.tsx", 'redirect(`${prefix}/login?login_error=` + encodeURIComponent(reason))', "Japanese auth error"],
  ["src/app/en/auth/error/page.tsx", 'redirect("/en/login?login_error=" + encodeURIComponent(reason))', "English auth error"],
  [
    "src/app/login/confirm/page.tsx",
    "LoginConfirmPageContent",
    "Japanese login confirmation",
  ],
  [
    "src/app/en/login/confirm/page.tsx",
    "LoginConfirmPageContent",
    "English login confirmation",
  ],
  [
    "src/app/evaluate/sent/[perceptionId]/page.tsx",
    "FriendIndividualGuide",
    "Japanese evaluation completion",
  ],
  [
    "src/app/en/evaluate/sent/[perceptionId]/page.tsx",
    "FriendIndividualGuide",
    "English evaluation completion",
  ],
]) {
  requireText(file, component, label);
}

for (const [file, localePath, label] of [
  ["src/app/about/page.tsx", '"/en/about"', "Japanese about English alternate"],
  ["src/app/en/about/page.tsx", '"/id/about"', "English about complete alternates"],
  ["src/app/articles/[slug]/page.tsx", "`/id/articles/${article.slug}`", "Japanese article complete alternates"],
  ["src/app/en/articles/[slug]/page.tsx", "`/id/articles/${article.slug}`", "English article complete alternates"],
]) {
  requireText(file, localePath, label);
}

requireText(
  "src/app/tako/page.tsx",
  "<TakoEntryPage />",
  "Japanese friend-feedback entry",
);
requireText(
  "src/components/en/EnTakoEntryPage.tsx",
  '<TakoEntryPage locale="en" />',
  "English friend-feedback entry",
);
requireText(
  "src/app/me/[token]/page.tsx",
  'locale="ja"',
  "Japanese result shell",
);
requireText(
  "src/app/en/me/[token]/page.tsx",
  'locale="en"',
  "English result shell",
);
for (const [file, label] of [
  ["src/app/me/[token]/loading.tsx", "Japanese result loading shell"],
  ["src/app/en/me/[token]/loading.tsx", "English result loading shell"],
]) {
  requireText(file, "<MeResultLoading />", label);
}
requireText(
  "src/components/result/MeResultPage.tsx",
  "<EnSiteFooter topBorder={false} />",
  "English result footer border parity",
);

for (const expected of [
  "TakoViewTracker",
  "MetaPurchaseDataLayer",
  "verifyPaidFullAccessCheckoutSession",
  "createMetaPurchaseClaimToken",
]) {
  requireText(
    "src/components/en/EnTakoResultPage.tsx",
    expected,
    `English friend-result ${expected}`,
  );
}
forbidText(
  "src/components/en/EnTakoResultPage.tsx",
  "ResultViewTracker",
  "English friend-result tracker mismatch",
);
requireText(
  "src/app/en/tako/[token]/page.tsx",
  "sessionId={query.session_id}",
  "English friend-result purchase restoration",
);

for (const [file, locale, label] of [
  ["src/app/tarot/[mode]/page.tsx", "ja", "Japanese tarot mode alternates"],
  ["src/app/en/tarot/[mode]/page.tsx", "en", "English tarot mode alternates"],
]) {
  requireText(file, `"${locale}"`, label);
  requireText(file, "`/id/tarot/${mode}`", label);
}
for (const expected of [
  '<TopHeader locale="en" />',
  '<TopFooter locale="en" />',
]) {
  requireText("src/app/en/tarot/layout.tsx", expected, "English tarot shared chrome");
}
forbidText(
  "src/app/en/layout.tsx",
  '<div lang="en"',
  "English-only root layout wrapper",
);
requireText(
  "src/components/LegalDocument.tsx",
  '<TopHeader locale={isEnglish ? "en" : isIndonesian ? "id" : "ja"} />',
  "shared legal header",
);
requireText(
  "src/components/LegalDocument.tsx",
  '<TopFooter locale={isEnglish ? "en" : isIndonesian ? "id" : "ja"} />',
  "shared legal footer",
);

if (failures.length) {
  console.error("English/Japanese parity verification failed:\n");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(
  `English/Japanese parity verified: ${japaneseRoutes.size} public routes, ${japaneseArticleSlugs.size} article slugs, shared core page shells.`,
);
