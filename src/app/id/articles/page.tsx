import ArticlesPage from "@/components/articles/ArticlesPage";
import type { Metadata } from "next";
import { ID_ARTICLES, ID_ARTICLE_CATEGORIES } from "@/lib/articles-id";
import { localizedAlternates, SITE_URL } from "@/lib/locale-seo";

export const metadata: Metadata = {
  title: "Artikel",
  description: "Panduan jelas tentang OCEAN, pemahaman diri, kecocokan, dan sudut pandang teman.",
  alternates: localizedAlternates("id", "/articles", "/ko/articles", "/en/articles", "/id/articles"),
  openGraph: {
    type: "website", locale: "id_ID", alternateLocale: ["ja_JP", "ko_KR", "en_US"],
    url: `${SITE_URL}/id/articles`, siteName: "Alice Personalities", title: "Artikel | Alice Personalities",
    description: "Panduan praktis tentang kepribadian, pemahaman diri, dan hubungan.",
    images: [{ url: "/characters/keyvisual.webp", width: 1536, height: 1024 }],
  },
};

export default function Page() {
  return <ArticlesPage locale="id" articles={ID_ARTICLES} categories={ID_ARTICLE_CATEGORIES} />;
}
