// 確認専用: 1タイプ単体のフル結果ページを本番でも踏めるプレビュールート。
// - /me の結果ページ (MePage) をそのまま再利用し、token/Supabase を介さずモックスコアで描画する。
//   MePage 側は ?previewType=<id> + fromPreview=1 でプレビュー分岐に入り、実ユーザーデータは
//   一切参照しない (モックのみ)。
// - フラグ非依存 (NEXT_PUBLIC_THIRTYTWO_ENABLED の状態に関わらず32タイプ表示可)。
// - 不正な typeId は 404。
// 例: /preview/sparkle-dolphin__R
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import MePage from "@/app/me/[token]/page";
import { GLOBAL_SITE_NAME, localizedAlternates } from "@/lib/locale-seo";
import { characterShareOgImagePath } from "@/lib/og-images";
import {
  allThirtyTwoTypeIds,
  thirtyTwoCharacterSlug,
  thirtyTwoEssence,
  thirtyTwoName,
  thirtyTwoZukanDesc,
  type ThirtyTwoTypeId,
} from "@/lib/thirty-two-types";

interface PreviewTypePageProps {
  params: Promise<{ typeId: string }>;
}

const BASE_URL = "https://www.watashi-torisetsu.com";

// 全32タイプをビルド時に静的生成する (2026-07-20 / Vercel コスト削減)。
// 内容はモックのみでユーザー固有要素が無いため、リクエスト毎の動的レンダリング
// (Function 起動・Cached 0%) は不要。未知の typeId は dynamicParams=false で
// ビルド時一覧に無ければ即 404 (Function を通らない)。
export const dynamicParams = false;

export function generateStaticParams() {
  return allThirtyTwoTypeIds().map((typeId) => ({ typeId }));
}

// タイプ別ランディングとして機能させる (トップ→/types→/preview で公開リンクされるため)。
// 汎用title重複を避け、キャラ名と肩書き/図鑑説明でメタを出し、canonical を自己参照・index許可。
// ※ /me 本体は owner_token 保護のため noindex だが、preview はモックのみで個人情報を含まない。
export async function generateMetadata({
  params,
}: PreviewTypePageProps): Promise<Metadata> {
  const { typeId } = await params;
  if (!(allThirtyTwoTypeIds() as string[]).includes(typeId)) return {};
  const id = typeId as ThirtyTwoTypeId;
  const name = thirtyTwoName(id);
  const essence = thirtyTwoEssence(id);
  const zukanDesc = thirtyTwoZukanDesc(id);
  const pageTitle = `${name}（${essence}）の性格・恋愛・相性`;
  const ogTitle = `${pageTitle}｜ワタシのトリセツ`;
  const description = `${name}（${essence}）の性格や特徴、恋愛・人間関係のクセを解説。${zukanDesc}`;
  const japaneseUrl = `${BASE_URL}/preview/${typeId}`;
  const imageUrl = characterShareOgImagePath(thirtyTwoCharacterSlug(id), "ja");
  return {
    title: pageTitle,
    description,
    alternates: localizedAlternates(
      "ja",
      `/preview/${typeId}`,
      `/ko/preview/${typeId}`,
      `/en/preview/${typeId}`,
      `/id/preview/${typeId}`,
    ),
    openGraph: {
      type: "website",
      locale: "ja_JP",
      alternateLocale: ["ko_KR", "en_US", "id_ID"],
      url: japaneseUrl,
      siteName: GLOBAL_SITE_NAME,
      title: ogTitle,
      description,
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: `${name}（${essence}）｜ワタシのトリセツ`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description,
      images: [imageUrl],
    },
    robots: { index: true, follow: true },
  };
}

export default async function PreviewTypePage({
  params,
}: PreviewTypePageProps) {
  const { typeId } = await params;
  const valid = (allThirtyTwoTypeIds() as string[]).includes(typeId);
  if (!valid) notFound();

  const id = typeId as ThirtyTwoTypeId;
  const name = thirtyTwoName(id);
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "ホーム", item: BASE_URL },
      {
        "@type": "ListItem",
        position: 2,
        name: "性格タイプ",
        item: `${BASE_URL}/types`,
      },
      { "@type": "ListItem", position: 3, name },
    ],
  };

  // MePage を子として描画。params.token は無視され、searchParams のプレビュー指定で
  // モック分岐に入る (fromPreview=1 により本番でも許可)。公開プレビューでは
  // previewLock を常に有効にし、課金後に解放される本文をサーバ側で解決・送信しない。
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <MePage
        params={Promise.resolve({ token: "preview" })}
        searchParams={Promise.resolve({
          previewType: typeId,
          fromPreview: "1",
          previewLock: "1",
        })}
      />
    </>
  );
}
