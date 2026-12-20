import { isServiceLocale, type Locale } from "@/i18n/config";
import { editions } from "@/i18n/editions";
import TopHeader from "@/components/top/TopPurchaseHeader";
import TopFooter from "@/components/top/TopFooter";
import TopHero from "@/components/top/TopHero";
import TopStats from "@/components/top/TopStats";
import { TopViewTracker } from "@/components/top/TopAnalytics";

const DIAGNOSED_COUNT = 1_000_000;

export default function TopPage({ locale }: { locale: Locale }) {
  const edition = editions[locale];
  return (
    <main className="flex flex-1 flex-col">
      <TopViewTracker locale={locale} />
      {isServiceLocale(locale) ? <TopHeader locale={locale} /> : edition?.header}
      <TopHero locale={locale} />
      <TopStats diagnosedCount={DIAGNOSED_COUNT} locale={locale} />
      {isServiceLocale(locale) ? <TopFooter locale={locale} /> : edition?.footer}
    </main>
  );
}
