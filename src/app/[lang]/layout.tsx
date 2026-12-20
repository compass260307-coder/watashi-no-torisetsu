import { notFound } from "next/navigation";
import { isLocale, LOCALES } from "@/i18n/config";
import { editions } from "@/i18n/editions";

export default async function Layout({ children, params }: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang) || !editions[lang]) notFound();
  return (
    <div lang={lang} dir={LOCALES[lang].direction} className="flex min-h-dvh flex-1 flex-col">
      {children}
    </div>
  );
}
