import { isServiceLocale, type Locale } from "@/i18n/config";
import { editions } from "@/i18n/editions";
import { pageCopy } from "@/i18n/catalog";
import TopHeader from "@/components/top/TopHeader";
import TopFooter from "@/components/top/TopFooter";
import { ArticleGrid, type ArticleCard } from "./ArticleGrid";

const fonts: Partial<Record<Locale, string>> = {
  ja: "var(--font-noto-sans), 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', Meiryo, sans-serif",
  ko: "var(--font-noto-sans), 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif",
};

export default function ArticlesPage({ locale, articles, categories }: {
  locale: Locale;
  articles: readonly ArticleCard[];
  categories: readonly string[];
}) {
  const { articlesTitle, articlesLead, all, category, read } = pageCopy[locale];
  const keep = locale === "ko" ? "break-keep " : "";
  // 本文はサーバーに残し、一覧に必要な項目だけを送る。
  const cards = [...articles]
    .sort((a, b) => b.published.localeCompare(a.published))
    .map(({ slug, listTitle, description, category, published, image, imageAlt }) => ({
      slug, listTitle, description, category, published, image, imageAlt,
    }));
  const visible = categories.filter(name => cards.some(card => card.category === name));
  const edition = editions[locale];
  return (
    <div className="flex flex-1 flex-col bg-white" style={{ fontFamily: fonts[locale] }}>
      {isServiceLocale(locale) ? <TopHeader locale={locale} /> : edition?.header}
      <main className="w-full flex-1 px-8 pb-20">
        <div className="mx-auto max-w-[1080px]">
          <section className="pt-12 md:pt-16">
            <h1 className={keep + "font-bold"} style={{ color: "#2E2E5C", fontSize: "clamp(28px, 5vw, 40px)", lineHeight: 1.45 }}>
              {articlesTitle}
            </h1>
            <p className={keep + "mt-4 text-[15px] leading-[2]"} style={{ color: "#2E2E5CB3" }}>
              {articlesLead}
            </p>
          </section>
          <ArticleGrid articles={cards} categories={visible} locale={locale} labels={{ all, category, read }} />
        </div>
      </main>
      {isServiceLocale(locale) ? <TopFooter locale={locale} /> : edition?.footer}
    </div>
  );
}
