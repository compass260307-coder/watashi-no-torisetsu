import { notFound } from "next/navigation";
import ArticlesPage from "@/components/articles/ArticlesPage";
import { SUPPORTED_LOCALES, isLocale, localePath } from "@/i18n/config";
import { editions } from "@/i18n/editions";
import { pageCopy } from "@/i18n/catalog";

export const dynamicParams = false;

export function generateStaticParams() {
  return SUPPORTED_LOCALES.filter(lang => editions[lang]?.articles).map(lang => ({ lang }));
}

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang) || !editions[lang]?.articles) notFound();
  const copy = pageCopy[lang];
  return {
    title: { absolute: copy.articlesTitle },
    description: copy.articlesLead,
    alternates: { canonical: localePath(lang, "/articles") },
  };
}

export default async function Page({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const articles = editions[lang]?.articles;
  if (!articles) notFound();
  return <ArticlesPage locale={lang} articles={articles.items} categories={articles.categories} />;
}
