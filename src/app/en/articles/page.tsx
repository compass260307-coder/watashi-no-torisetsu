import ArticlesPage from "@/components/articles/ArticlesPage";
import type { Metadata } from "next";
import { EN_ARTICLES, EN_ARTICLE_CATEGORIES } from "@/lib/articles-en";
import { EN_BRAND_NAME, localizedAlternates, SITE_URL } from "@/lib/locale-seo";

const TITLE = `Personality Test Guides | ${EN_BRAND_NAME}`;
const DESCRIPTION = "Learn about the Big Five, explore compatibility, and make sense of feedback from friends.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: localizedAlternates(
    "en",
    "/articles",
    "/ko/articles",
    "/en/articles",
    "/id/articles",
  ),
  openGraph: {
    type: "website",
    locale: "en_US",
    alternateLocale: ["ja_JP", "ko_KR"],
    url: `${SITE_URL}/en/articles`,
    siteName: EN_BRAND_NAME,
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: "/characters/keyvisual.webp", width: 1536, height: 1024 }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/characters/keyvisual.webp"],
  },
};

export default function Page() {
  return <ArticlesPage locale="en" articles={EN_ARTICLES} categories={EN_ARTICLE_CATEGORIES} />;
}
