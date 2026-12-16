import type { Metadata } from "next";
import TypesGalleryPage from "@/components/types/TypesGalleryPage";
import { GLOBAL_SITE_NAME, localizedAlternates } from "@/lib/locale-seo";

const BASE_URL = "https://www.watashi-torisetsu.com";
const PAGE_TITLE = "32の性格タイプ一覧（海・陸・空・未知）";
const PAGE_DESCRIPTION =
  "ワタシのトリセツの32の性格タイプを、海・陸・空・未知の4つのグループで紹介。Big Five理論ベースの性格診断で分かる、あなたと友達のタイプをチェックしよう。";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: localizedAlternates(
    "ja",
    "/types",
    "/ko/types",
    "/en/types",
    "/id/types",
  ),
  openGraph: {
    type: "website",
    locale: "ja_JP",
    alternateLocale: ["ko_KR", "en_US", "id_ID"],
    url: `${BASE_URL}/types`,
    siteName: GLOBAL_SITE_NAME,
    title: `${PAGE_TITLE}｜ワタシのトリセツ`,
    description: PAGE_DESCRIPTION,
    images: [{ url: "/ogp-v5.jpg", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${PAGE_TITLE}｜ワタシのトリセツ`,
    description: PAGE_DESCRIPTION,
    images: ["/ogp-v5.jpg"],
  },
};

const breadcrumbJsonLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "ホーム", item: BASE_URL },
    { "@type": "ListItem", position: 2, name: "性格タイプ" },
  ],
};

export default function TypesPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <TypesGalleryPage locale="ja" />
    </>
  );
}
