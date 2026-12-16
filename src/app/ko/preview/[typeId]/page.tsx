import type { Metadata } from "next";
import { notFound } from "next/navigation";
import MeResultPage from "@/components/result/MeResultPage";
import { KO_RESULT_TYPES } from "@/i18n/ko/result";
import { KO_TYPE_ZUKAN_DESCRIPTIONS } from "@/i18n/ko/types";
import { KO_DEFAULT_OG_IMAGE, KO_SITE_NAME } from "@/lib/locale-seo";
import { characterShareOgImagePath } from "@/lib/og-images";
import {
  allThirtyTwoTypeIds,
  thirtyTwoCharacterSlug,
  type ThirtyTwoTypeId,
} from "@/lib/thirty-two-types";

interface KoreanPreviewTypePageProps {
  params: Promise<{ typeId: string }>;
}

const BASE_URL = "https://www.watashi-torisetsu.com";
const TYPE_IDS = allThirtyTwoTypeIds();
const TYPE_ID_SET = new Set<string>(TYPE_IDS);

export const dynamicParams = false;

export function generateStaticParams() {
  return TYPE_IDS.map((typeId) => ({ typeId }));
}

export async function generateMetadata({
  params,
}: KoreanPreviewTypePageProps): Promise<Metadata> {
  const { typeId } = await params;
  if (!TYPE_ID_SET.has(typeId)) return {};

  const id = typeId as ThirtyTwoTypeId;
  const type = KO_RESULT_TYPES[id];
  const japaneseUrl = `${BASE_URL}/preview/${typeId}`;
  const koreanUrl = `${BASE_URL}/ko/preview/${typeId}`;
  const englishUrl = `${BASE_URL}/en/preview/${typeId}`;
  const indonesianUrl = `${BASE_URL}/id/preview/${typeId}`;
  const imageUrl = characterShareOgImagePath(thirtyTwoCharacterSlug(id), "ko");

  return {
    title: type.essence,
    description: KO_TYPE_ZUKAN_DESCRIPTIONS[id],
    alternates: {
      canonical: koreanUrl,
      languages: {
        "ja-JP": japaneseUrl,
        "ko-KR": koreanUrl,
        "en-US": englishUrl,
        "id-ID": indonesianUrl,
        "x-default": japaneseUrl,
      },
    },
    openGraph: {
      locale: "ko_KR",
      alternateLocale: ["ja_JP", "en_US", "id_ID"],
      url: koreanUrl,
      siteName: KO_SITE_NAME,
      title: `${type.essence} | 앨리스 진단`,
      description: KO_TYPE_ZUKAN_DESCRIPTIONS[id],
      images: [
        {
          url: imageUrl,
          width: KO_DEFAULT_OG_IMAGE.width,
          height: KO_DEFAULT_OG_IMAGE.height,
          alt: `${type.essence} | 앨리스 진단`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${type.essence} | 앨리스 진단`,
      description: KO_TYPE_ZUKAN_DESCRIPTIONS[id],
      images: [imageUrl],
    },
    robots: { index: true, follow: true },
  };
}

export default async function KoreanPreviewTypePage({
  params,
}: KoreanPreviewTypePageProps) {
  const { typeId } = await params;
  if (!TYPE_ID_SET.has(typeId)) notFound();

  return (
    <MeResultPage
      params={Promise.resolve({ token: "preview" })}
      searchParams={Promise.resolve({
        previewType: typeId,
        fromPreview: "1",
        previewLock: "1",
      })}
      locale="ko"
    />
  );
}
