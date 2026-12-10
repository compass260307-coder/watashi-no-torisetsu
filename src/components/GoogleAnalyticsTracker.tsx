"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  isMeasurementExcludedPath,
  isThirdPartyMeasurementEnabled,
  maskOwnerTokenInPath,
  maskOwnerTokenInUrl,
} from "@/lib/third-party-measurement";

declare global {
  interface Window {
    gtag?: (
      command: "config" | "event" | "set" | "consent" | "js",
      targetId: string | Date | Record<string, unknown>,
      params?: Record<string, unknown>,
    ) => void;
    dataLayer?: unknown[];
  }
}

// Next.js App Router のページ内の移動 (SPA 遷移) を計測する。
// 最初の表示の page_view は GoogleAnalytics の初期化スクリプトが送る。
// それ以降は、pathname / searchParams が変わるたびに、ここから page_view を送る (2026-12-10)。
//
// gtag.js が自動で送る「ブラウザの履歴イベントに基づくページの変更」の page_view は、
// アドレスバーの URL と直前の URL をそのまま使い、こちらから渡した値では上書きできない。
// 本人用 URL の合言葉を伏せて送るため、GA の管理画面でその自動送信を切って使う
// (切っていないと、自動の分とここからの分で page_view が二重になる)。
export default function GoogleAnalyticsTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  const isProduction = isThirdPartyMeasurementEnabled();
  // 直前に表示していたページの URL (伏せる前の値)。最初の表示では null。
  const previousUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isProduction || !gaId || typeof window === "undefined") return;

    const queryString = searchParams.toString();
    const url = queryString ? `${pathname}?${queryString}` : pathname;
    const origin = window.location.origin;
    const currentUrl = origin + url;
    const previousUrl = previousUrlRef.current;
    previousUrlRef.current = currentUrl;
    if (previousUrl === currentUrl) return;

    if (!window.gtag) return;
    // 社内向けページ (/internal/) へ移ったときは送らない。
    if (isMeasurementExcludedPath(pathname)) return;

    if (previousUrl === null) {
      // 最初の表示。本人用 URL の合言葉は伏せてから渡す。
      window.gtag("config", gaId, { page_path: maskOwnerTokenInPath(url) });
      return;
    }

    const pageReferrer = maskOwnerTokenInUrl(previousUrl, origin);
    // 以降のイベントに付く「前のページ」も、伏せた値にそろえる。
    window.gtag("set", { page_referrer: pageReferrer });
    window.gtag("event", "page_view", {
      page_path: maskOwnerTokenInPath(url),
      page_location: maskOwnerTokenInUrl(currentUrl, origin),
      page_referrer: pageReferrer,
    });
  }, [pathname, searchParams, gaId, isProduction]);

  return null;
}
