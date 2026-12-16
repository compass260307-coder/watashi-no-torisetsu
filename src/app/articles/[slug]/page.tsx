import { GLOBAL_SITE_NAME } from "@/lib/locale-seo";
// 記事詳細 (/articles/[slug])。SEO 用の解説コンテンツ。
// 内容は src/lib/articles.ts が単一情報源 (UI / metadata / JSON-LD すべてここから派生)。
// /preview/[typeId] と同じくビルド時に静的生成し、未知 slug は即 404。
// デザインは /about の読み物スタイル (白基調・ネイビー・左寄せ章立て) に合わせる。
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import TopHeader from "@/components/top/TopHeader";
import TopFooter from "@/components/top/TopFooter";
import { ArticleCover } from "@/components/articles/ArticleCover";
import { ARTICLES, getArticle, getRelatedArticles } from "@/lib/articles";
import { localizedAlternates } from "@/lib/locale-seo";

const BASE_URL = "https://www.watashi-torisetsu.com";

const FONT_STACK =
  "var(--font-noto-sans), 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', Meiryo, sans-serif";

const NAVY = "#2E2E5C";
const SORA = "#5B5BEF";

// 目次を出す節の数の下限。短い記事 (3〜5節) には出さない。
const TOC_MIN_SECTIONS = 8;

function sectionId(index: number) {
  return `section-${index + 1}`;
}

// 「2.1 下位構造から分かること」のように「数字.数字」で始まる見出しは小節として扱う。
function isSubsection(heading: string) {
  return /^\d+\.\d+\s/.test(heading);
}

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return ARTICLES.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = getArticle(slug);
  if (!article) return {};
  return {
    title: article.title,
    description: article.description,
    alternates: localizedAlternates(
      "ja",
      `/articles/${article.slug}`,
      `/ko/articles/${article.slug}`,
      `/en/articles/${article.slug}`,
      `/id/articles/${article.slug}`,
    ),
    openGraph: {
      type: "article",
      locale: "ja_JP",
      alternateLocale: ["ko_KR", "en_US", "id_ID"],
      siteName: GLOBAL_SITE_NAME,
      title: `${article.title}｜ワタシのトリセツ`,
      description: article.description,
      url: `${BASE_URL}/articles/${article.slug}`,
      images: [{ url: "/ogp-v6.jpg", width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${article.title}｜ワタシのトリセツ`,
      description: article.description,
      images: ["/ogp-v6.jpg"],
    },
  };
}

export default async function ArticlePage({ params }: ArticlePageProps) {
  const { slug } = await params;
  const article = getArticle(slug);
  if (!article) notFound();

  const url = `${BASE_URL}/articles/${article.slug}`;
  const related = getRelatedArticles(article.slug);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${url}#article`,
        headline: article.title,
        description: article.description,
        datePublished: article.published,
        dateModified: article.updated ?? article.published,
        inLanguage: "ja-JP",
        mainEntityOfPage: url,
        author: { "@id": `${BASE_URL}/#organization` },
        publisher: { "@id": `${BASE_URL}/#organization` },
        image: `${BASE_URL}/ogp-v6.jpg`,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "ホーム", item: BASE_URL },
          {
            "@type": "ListItem",
            position: 2,
            name: "記事",
            item: `${BASE_URL}/articles`,
          },
          { "@type": "ListItem", position: 3, name: article.listTitle },
        ],
      },
      // author/publisher の参照先 (トップと同じ @id で宣言し直す)
      {
        "@type": "Organization",
        "@id": `${BASE_URL}/#organization`,
        name: "ワタシのトリセツ運営事務局",
        url: BASE_URL,
      },
    ],
  };

  return (
    <div
      className="flex flex-1 flex-col bg-white"
      style={{ fontFamily: FONT_STACK }}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <TopHeader />

      {/* 横幅はフッター (TopFooter) と同じ構造 (外側 px-8 + 内側 max-w-[1080px]) で揃える */}
      <main className="w-full flex-1 px-8 pb-20">
        <div className="mx-auto max-w-[1080px]">
        {/* パンくず */}
        <nav
          aria-label="パンくず"
          className="pt-8 text-[12px]"
          style={{ color: `${NAVY}80` }}
        >
          <Link href="/" className="hover:underline">
            ホーム
          </Link>
          <span aria-hidden className="mx-1.5">
            /
          </span>
          <Link href="/articles" className="hover:underline">
            記事
          </Link>
        </nav>

        <article>
          <header className="pt-6">
            <p
              className="text-[12px] font-bold tracking-wide"
              style={{ color: SORA }}
            >
              {article.category}
            </p>
            <h1
              className="font-bold"
              style={{
                color: NAVY,
                fontSize: "clamp(26px, 4.5vw, 36px)",
                lineHeight: 1.5,
              }}
            >
              {article.title}
            </h1>
            <p className="mt-3 text-[12px]" style={{ color: `${NAVY}80` }}>
              <time dateTime={article.published}>
                {article.published.replaceAll("-", ".")}
              </time>
              {article.updated && (
                <>
                  {" "}
                  (更新:{" "}
                  <time dateTime={article.updated}>
                    {article.updated.replaceAll("-", ".")}
                  </time>
                  )
                </>
              )}
            </p>
          </header>

          <ArticleCover
            src={article.image}
            alt={article.imageAlt}
            detail
          />

          {article.abstract && (
            <section
              aria-label="要旨"
              className="mt-8 rounded-2xl border-2 px-5 py-5 md:px-7 md:py-6"
              style={{ borderColor: "#E3E6F5" }}
            >
              <h2
                className="text-[13px] font-bold tracking-[0.2em]"
                style={{ color: SORA }}
              >
                要旨
              </h2>
              <div
                className="mt-3 flex flex-col gap-3 text-[14px] leading-[1.9]"
                style={{ color: `${NAVY}CC` }}
              >
                {article.abstract.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            </section>
          )}

          <div
            className="mt-8 flex flex-col gap-4 text-[15px] leading-[2]"
            style={{ color: `${NAVY}CC` }}
          >
            {article.lead.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>

          {/* 目次: 節の多い長い記事だけ出す。小節 (「2.1 ...」) は一段下げる */}
          {article.sections.length >= TOC_MIN_SECTIONS && (
            <nav
              aria-label="目次"
              className="mt-10 border-y-2 py-5"
              style={{ borderColor: "#E3E6F5" }}
            >
              <h2
                className="text-[13px] font-bold tracking-[0.2em]"
                style={{ color: SORA }}
              >
                目次
              </h2>
              <ol className="mt-3 flex flex-col gap-1.5 text-[14px] leading-[1.7]">
                {article.sections.map((section, index) => (
                  <li
                    key={section.heading}
                    className={isSubsection(section.heading) ? "pl-5" : ""}
                  >
                    <a
                      href={`#${sectionId(index)}`}
                      className="hover:underline"
                      style={{ color: `${NAVY}CC` }}
                    >
                      {section.heading}
                    </a>
                  </li>
                ))}
                {article.references && (
                  <li>
                    <a
                      href="#references"
                      className="hover:underline"
                      style={{ color: `${NAVY}CC` }}
                    >
                      文献
                    </a>
                  </li>
                )}
              </ol>
            </nav>
          )}

          {article.sections.map((section, index) => (
            <section
              key={section.heading}
              id={sectionId(index)}
              className={`scroll-mt-20 ${
                isSubsection(section.heading) ? "mt-10" : "mt-14"
              }`}
            >
              {section.scene && (
                <Image
                  src={section.scene.src}
                  alt={section.scene.alt}
                  width={section.scene.width}
                  height={section.scene.height}
                  sizes="(min-width: 544px) 480px, calc(100vw - 64px)"
                  className="mx-auto mb-8 block h-auto w-full max-w-[480px]"
                />
              )}
              <h2
                className={
                  isSubsection(section.heading)
                    ? "text-[17px] font-bold leading-snug md:text-[19px]"
                    : "text-[20px] font-bold leading-snug md:text-[24px]"
                }
                style={{ color: NAVY }}
              >
                {section.heading}
              </h2>
              <div
                className="mt-5 flex flex-col gap-4 text-[15px] leading-[2]"
                style={{ color: `${NAVY}CC` }}
              >
                {section.paragraphs.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
              {section.list && (
                <ul className="mt-5 flex flex-col gap-4">
                  {section.list.map((item) => (
                    <li
                      key={item.term}
                      className="rounded-2xl border-2 p-5"
                      style={{ borderColor: "#E3E6F5" }}
                    >
                      <h3
                        className="text-[15px] font-bold leading-snug"
                        style={{ color: NAVY }}
                      >
                        {item.term}
                      </h3>
                      <p
                        className="mt-1.5 text-[14px] leading-[1.9]"
                        style={{ color: `${NAVY}B3` }}
                      >
                        {item.body}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          {article.references && (
            <section id="references" className="mt-14 scroll-mt-20">
              <h2
                className="text-[20px] font-bold leading-snug md:text-[24px]"
                style={{ color: NAVY }}
              >
                文献
              </h2>
              <ul
                className="mt-5 flex flex-col gap-3 text-[13px] leading-[1.8]"
                style={{ color: `${NAVY}B3` }}
              >
                {article.references.map((reference) => (
                  <li key={reference} className="break-words pl-5 -indent-5">
                    {reference}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </article>

        {/* CTA: /about と同じ sora-cta ピル */}
        <section className="mt-16 text-center">
          <p
            className="text-[18px] font-bold leading-snug md:text-[20px]"
            style={{ color: NAVY }}
          >
            まずは、自分の5因子を測ってみよう。
          </p>
          <Link
            href="/diagnosis"
            className="sora-cta mt-6 inline-block rounded-full px-14 py-4 text-center text-[20px] font-bold transition-all duration-150 hover:translate-y-px active:translate-y-0.5"
          >
            無料で性格診断テストを受ける →
          </Link>
        </section>

        {/* 関連リンク (内部リンク: 関連記事でのトピック回遊 + /types /about) */}
        <nav aria-label="関連ページ" className="mt-14">
          <h2
            className="text-[16px] font-bold leading-snug"
            style={{ color: NAVY }}
          >
            あわせて読みたい
          </h2>
          <ul className="mt-4 flex flex-col gap-2.5">
            {related.map((a) => (
              <li key={a.slug}>
                <Link
                  href={`/articles/${a.slug}`}
                  className="text-[14px] font-bold underline underline-offset-4"
                  style={{ color: SORA }}
                >
                  {a.listTitle} →
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/types"
                className="text-[14px] font-bold underline underline-offset-4"
                style={{ color: SORA }}
              >
                32の性格タイプ一覧を見る →
              </Link>
            </li>
            <li>
              <Link
                href="/about"
                className="text-[14px] font-bold underline underline-offset-4"
                style={{ color: SORA }}
              >
                ワタシのトリセツの仕組みを知る →
              </Link>
            </li>
          </ul>
        </nav>
        </div>
      </main>

      <TopFooter />
    </div>
  );
}
