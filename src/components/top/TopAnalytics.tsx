"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { SmoothImage } from "@/components/ui/SmoothImage";
import { localePath, type Locale as TopLocale } from "@/i18n/config";
import { resolveAcquisitionForSave } from "@/lib/acquisition";
import { track } from "@/lib/track";

function topViewMetadata(locale: TopLocale) {
  if (locale !== "ja") return {};
  let source: string | null = null;
  let medium: string | null = null;
  try {
    const acq = resolveAcquisitionForSave(window.location.search);
    source = acq.source?.slice(0, 100) ?? null;
    medium = acq.medium?.slice(0, 100) ?? null;
  } catch { /* 流入元の取得失敗でも表示数は記録する。 */ }
  return {
    top_viewport: window.matchMedia("(min-width: 640px)").matches ? "pc" : "mobile",
    acqSource: source,
    acqMedium: medium,
  };
}

export function TopViewTracker({ locale }: { locale: TopLocale }) {
  const tracked = useRef(false);

  useLayoutEffect(() => {
    if (tracked.current) return;
    tracked.current = true;
    track("top_viewed", { metadata: { locale, page: "top", ...topViewMetadata(locale) } });
  }, [locale]);

  return null;
}

export function trackTopCta(locale: TopLocale) {
  track("top_cta_clicked", {
    metadata: {
      locale,
      page: "top",
      destination: "diagnosis",
      ...topViewMetadata(locale),
    },
  });
}

// Shares the existing TOP tracking entry, so the CTA adds no standalone chunk.
export function TopDiagnosisCta({ locale, children, href }: { locale: TopLocale; children: ReactNode; href?: string }) {
  return <Link
    href={href ?? localePath(locale, "/diagnosis")}
    prefetch={false}
    onClick={() => trackTopCta(locale)}
    className="sora-cta top-hero-cta block w-full rounded-full px-6 py-4 sm:px-16 text-center font-bold transition-all duration-150 hover:translate-y-px active:translate-y-0.5 lg:inline-block lg:w-auto lg:min-w-[380px]"
    style={{ boxShadow: "0 8px 20px rgba(91,91,239,0.30)" }}
  >{children}</Link>;
}

// Reuse the diagnosis image runtime without a fade or unconditional mobile hint.
export function TopHeroImage({ mobile, desktop }: { mobile: string; desktop: string }) {
  return <picture>
    <source media="(min-width: 640px)" srcSet={desktop} />
    <SmoothImage src={mobile} alt="" fill unoptimized fadeIn={false}
      loading="eager" fetchPriority="high"
      style={{ objectFit: "cover", objectPosition: "center bottom" }} />
  </picture>;
}
