import { notFound } from "next/navigation";
import TopPage from "@/components/top/TopPage";
import { SUPPORTED_LOCALES, isLocale } from "@/i18n/config";
import { editions } from "@/i18n/editions";

export const dynamicParams = false;

export function generateStaticParams() {
  return SUPPORTED_LOCALES.filter(lang => editions[lang]?.home).map(lang => ({ lang }));
}

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props) {
  const { lang } = await params;
  const home = isLocale(lang) && editions[lang]?.home;
  if (!home) notFound();
  return { title: { absolute: home.title }, description: home.description, alternates: { canonical: "/" + lang } };
}

export default async function Page({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang) || !editions[lang]?.home) notFound();
  return <TopPage locale={lang} />;
}
