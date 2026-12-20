import ArticlesPage from "@/components/articles/ArticlesPage";
import type { Metadata } from "next";
import {
  KO_ARTICLES,
  KO_ARTICLE_CATEGORIES,
} from "@/lib/articles-ko";
import {
  KO_DEFAULT_OG_IMAGE,
  KO_SEO_KEYWORDS,
  KO_SITE_NAME,
  localizedAlternates,
  SITE_URL,
} from "@/lib/locale-seo";


const DESCRIPTION =
  "OCEAN 진단(빅파이브)과 성격심리학을 쉽게 설명하는 앨리스 진단 글·칼럼 목록입니다. 성격 진단을 받기 전에도, 결과를 더 깊이 이해하고 싶을 때도 읽어 보세요.";

export const metadata: Metadata = {
  title: { absolute: "글·칼럼 | 앨리스 진단" },
  description: DESCRIPTION,
  keywords: [
    ...KO_SEO_KEYWORDS,
    "OCEAN 진단 글",
    "빅파이브 설명",
    "성격심리학",
    "자기 이해 칼럼",
  ],
  alternates: localizedAlternates("ko", "/articles", "/ko/articles", "/en/articles"),
  openGraph: {
    type: "website",
    locale: "ko_KR",
    alternateLocale: ["ja_JP", "en_US"],
    url: `${SITE_URL}/ko/articles`,
    siteName: KO_SITE_NAME,
    title: "글·칼럼 | 앨리스 진단",
    description:
      "OCEAN 진단(빅파이브)과 성격심리학을 쉽게 설명하는 글을 모았어요.",
    images: [KO_DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "글·칼럼 | 앨리스 진단",
    description: DESCRIPTION,
    images: [KO_DEFAULT_OG_IMAGE.url],
  },
  robots: { index: true, follow: true },
};

export default function Page() {
  return <ArticlesPage locale="ko" articles={KO_ARTICLES} categories={KO_ARTICLE_CATEGORIES} />;
}
