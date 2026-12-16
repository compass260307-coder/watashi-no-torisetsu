import type { Metadata } from "next";
import { notFound } from "next/navigation";
import MeResultPage from "@/components/result/MeResultPage";
import { EN_RESULT_TYPES } from "@/i18n/en/result";
import { EN_BRAND_NAME, localizedAlternates, SITE_URL } from "@/lib/locale-seo";
import { allThirtyTwoTypeIds, type ThirtyTwoTypeId } from "@/lib/thirty-two-types";

type Props = { params: Promise<{ typeId: string }> };

const TYPE_IDS = allThirtyTwoTypeIds();
const TYPE_ID_SET = new Set<string>(TYPE_IDS);

export const dynamicParams = false;

export function generateStaticParams() {
  return TYPE_IDS.map((typeId) => ({ typeId }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { typeId } = await params;
  if (!TYPE_ID_SET.has(typeId)) return {};
  const type = EN_RESULT_TYPES[typeId as ThirtyTwoTypeId];
  const japanesePath = `/preview/${typeId}`;
  const koreanPath = `/ko/preview/${typeId}`;
  const englishPath = `/en/preview/${typeId}`;
  const indonesianPath = `/id/preview/${typeId}`;
  return {
    title: type.essence,
    description: type.oneLiner,
    alternates: localizedAlternates(
      "en",
      japanesePath,
      koreanPath,
      englishPath,
      indonesianPath,
    ),
    openGraph: {
      locale: "en_US",
      alternateLocale: ["ja_JP", "ko_KR", "id_ID"],
      url: `${SITE_URL}${englishPath}`,
      title: `${type.essence} | ${EN_BRAND_NAME}`,
      description: type.oneLiner,
      siteName: EN_BRAND_NAME,
      images: [{ url: "/characters/keyvisual.webp", width: 1536, height: 1024, alt: `${type.essence} personality type` }],
    },
    twitter: { card: "summary_large_image", title: `${type.essence} | ${EN_BRAND_NAME}`, description: type.oneLiner, images: ["/characters/keyvisual.webp"] },
    robots: { index: true, follow: true },
  };
}

export default async function EnglishPreviewTypePage({ params }: Props) {
  const { typeId } = await params;
  if (!TYPE_ID_SET.has(typeId)) notFound();
  return (
    <MeResultPage
      params={Promise.resolve({ token: "preview" })}
      searchParams={Promise.resolve({
        previewType: typeId,
        previewLock: "1",
        fromPreview: "1",
      })}
      locale="en"
    />
  );
}
