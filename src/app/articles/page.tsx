import ArticlesPage from "@/components/articles/ArticlesPage";
import { GLOBAL_SITE_NAME } from "@/lib/locale-seo";
// 記事一覧 (/articles)。SEO 用解説コンテンツの入り口。
// 記事は src/lib/articles.ts が単一情報源。
// カード表示とカテゴリー絞り込みは ArticleGrid (client) に委譲。
// このページ自体は静的なままで、初期HTMLに全記事が含まれる (SEO / Vercel コスト対策)。
import type { Metadata } from "next";
import { ARTICLES, ARTICLE_CATEGORIES } from "@/lib/articles";
import { localizedAlternates, SITE_URL } from "@/lib/locale-seo";



export const metadata: Metadata = {
  title: "記事",
  description:
    "ビッグファイブ（Big Five）や性格心理学を、研究にもとづいて解説する、ワタシのトリセツの記事一覧。性格診断を受ける前の予習にも、結果を深く知るためにも。",
  alternates: localizedAlternates(
    "ja",
    "/articles",
    "/ko/articles",
    "/en/articles",
    "/id/articles",
  ),
  openGraph: {
    type: "website",
    locale: "ja_JP",
    alternateLocale: ["ko_KR", "en_US"],
    url: `${SITE_URL}/articles`,
    siteName: GLOBAL_SITE_NAME,
    title: "記事｜ワタシのトリセツ",
    description:
      "ビッグファイブ（Big Five）や性格心理学を、研究にもとづいて解説する記事一覧。",
    images: [{ url: "/ogp-v6.jpg", width: 1200, height: 630 }],
  },
};

export default function Page() {
  return <ArticlesPage locale="ja" articles={ARTICLES} categories={ARTICLE_CATEGORIES} />;
}
