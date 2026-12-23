import type { CSSProperties } from "react";
import { TopDiagnosisCta, TopHeroImage } from "@/components/top/TopAnalytics";
import { editions } from "@/i18n/editions";
import { pageCopy } from "@/i18n/catalog";
import type { Locale } from "@/i18n/config";
import { FELT_HERO_BACKGROUNDS, TOP_HERO_BACKGROUNDS } from "@/lib/top-hero-background";

// H1・本文ともゴシック (Noto Sans JP)。H1 は 800(極太) で塊感を出す。
const FONT_STACK =
  "var(--font-noto-sans), 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', Meiryo, sans-serif";

export default function TopHero({
  locale = "ja",
}: {
  locale?: Locale;
}) {
  const copy = pageCopy[locale];
  const isKorean = locale === "ko";
  const { desktop, mobile } = TOP_HERO_BACKGROUNDS;
  const preload = locale === "ja" ? FELT_HERO_BACKGROUNDS : TOP_HERO_BACKGROUNDS;
  return (
    <>
      <link rel="preload" as="image" href={preload.desktop} media="(min-width: 640px)" />
      <link rel="preload" as="image" href={preload.mobile} media="(max-width: 639px)" />
      {locale === "ja" && (
        // スクリプト無効時も、ストリーミングで非表示のままになるトップを同じフェルト版で表示する。
        <noscript>
          <style>{'@layer base { div[hidden]:has(> main > .top-hero-bg[data-locale="ja"]) { display: contents !important; } }'}</style>
        </noscript>
      )}
    <section
      data-locale={locale}
      className="top-hero-bg relative h-[178vw] w-full overflow-hidden sm:h-[61vw] sm:min-h-[78vh]"
      style={{ backgroundImage: "none", fontFamily: isKorean ? undefined : FONT_STACK }}
    >
      {locale === "ja" ? (
        <div className="top-hero-art absolute inset-0 bg-cover bg-bottom" style={{
          "--felt-mobile": `url("${FELT_HERO_BACKGROUNDS.mobile}")`,
          "--felt-desktop": `url("${FELT_HERO_BACKGROUNDS.desktop}")`,
        } as CSSProperties} />
      ) : (
        <TopHeroImage mobile={mobile} desktop={desktop} />
      )}
      {/* キービジュアルは従来と同じ cover/center bottom でフルブリード。
          上端の純白をクロップして白余白を詰める。上端の雲の切れ目を、青空に届かない
          ごく短い白グラデ(h-5%)だけで軽く溶かす(空を白く曇らせない)。 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-[5%]"
        style={{
          background:
            "linear-gradient(to bottom, #FFFFFF 0%, rgba(255,255,255,0.5) 55%, rgba(255,255,255,0) 100%)",
        }}
      />

      <div className="top-hero-content absolute inset-x-0 top-[14%] z-10 mx-auto w-full max-w-[1160px] px-6 text-center sm:top-[22%] lg:px-0">
        <h1 className={isKorean ? "top-hero-h1 break-keep" : "top-hero-h1"}>
          {locale !== "ja" ? copy.heroTitle : (
            <>
              「友達から見たワタシは、
              <br className="sm:hidden" />
              どんな性格？」
            </>
          )}
        </h1>

        <p className={`top-hero-sub mx-auto max-w-[720px]${isKorean ? " break-keep" : ""}`}>
          {locale !== "ja" ? (
            <>
              {copy.heroLead}
              <br className="hidden sm:inline" />
              {copy.heroEnd}
            </>
          ) : (
            <>
              自分と友達の結果を比べて、『ほんとうのワタシ』を、
              <br />
              {copy.heroEnd}
            </>
          )}
        </p>

        {/* CTA: どっしり横長 / 全幅(SP)。日本語の文言は A/B（docs/ENDED_AB_TESTS.md の top-cta-label）で上回った「テストを受ける」 */}
        <div className="top-hero-cta-wrap">
          <TopDiagnosisCta locale={locale} href={editions[locale]?.home?.diagnosisPath}>
            {copy.heroButton}
          </TopDiagnosisCta>
        </div>
      </div>
    </section>
    </>
  );
}
