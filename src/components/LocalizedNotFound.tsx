"use client";

import { useEffect, useRef } from "react";
import recoveryImage from "../../public/types/penguin-recovery.webp";
import { usePathname } from "next/navigation";
import { NotFoundScreenJa } from "@/components/ErrorScreens";
import { reportErrorScreen } from "@/lib/error-screen-tracking";
import { findStaleOwnerToken, recoverStaleOwnerToken } from "@/lib/stale-owner-token";

const COPY = {
  ja: {
    title: "ページが見つかりませんでした",
    description: "URL が間違っているか、ページが移動された可能性があります。",
    cta: "トップに戻る",
    homeHref: "/",
  },
  ko: {
    title: "페이지를 찾을 수 없습니다",
    description: "URL이 잘못되었거나 페이지가 이동되었을 수 있습니다.",
    cta: "홈으로 돌아가기",
    homeHref: "/ko",
  },
  en: {
    title: "Page not found",
    description: "The URL may be incorrect, or the page may have moved.",
    cta: "Back to home",
    homeHref: "/en",
  },
  id: {
    title: "Halaman tidak ditemukan",
    description: "URL mungkin salah atau halaman telah dipindahkan.",
    cta: "Kembali ke beranda",
    homeHref: "/id",
  },
} as const;

// 結果ページ・友達診断ページの URL (言語の区切りを含む)。
const RESULT_PATH = /^\/(?:(?:ko|en|id)\/)?(?:me|tako)\/[^/]+/;

export function LocalizedNotFound() {
  const pathname = usePathname();
  const locale =
    pathname === "/en" || pathname.startsWith("/en/")
      ? "en"
      : pathname === "/ko" || pathname.startsWith("/ko/")
        ? "ko"
        : pathname === "/id" || pathname.startsWith("/id/")
          ? "id"
          : "ja";
  const copy = COPY[locale];

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  // 404 が出た回数の記録 (全言語)。結果ページの URL で来た人は別の種類として数える。
  const reported = useRef(false);
  useEffect(() => {
    if (reported.current) return; // 1回の表示で1件だけ
    reported.current = true;
    let hasResult = false;
    try {
      hasResult = Boolean(localStorage.getItem("torisetsu_owner_token"));
    } catch {
      // 保存領域が使えない環境
    }
    const isResultPath = RESULT_PATH.test(window.location.pathname);
    // 開けなかった鍵が、この端末に保存された鍵そのものか (古い鍵が残っている)。
    const stale = isResultPath ? findStaleOwnerToken(window.location.pathname) : null;
    reportErrorScreen(isResultPath ? "result_not_found" : "not_found", {
      has_result: hasResult,
      ...(isResultPath ? { stale_token: stale !== null, redirected_to_top: true } : {}),
    });
    if (!isResultPath) return;
    // 結果ページ・友達診断ページの URL で結果が無いときは、案内の画面を出さずにトップへ移す
    // (2026-12-14 決定。案内の画面からは、ほぼ全員がそのまま離れていた)。
    // 古い鍵なら、先に今の鍵への差し替えを試し、差し替えられなかったときだけトップへ移す
    // (lib/stale-owner-token.ts)。
    const toTop = () => window.location.replace(copy.homeHref);
    if (stale) {
      void recoverStaleOwnerToken(stale).then((outcome) => {
        if (outcome !== "recovered") toTop();
      });
    } else {
      toTop();
    }
  }, [copy.homeHref]);

  // トップへ移すまでのあいだは、案内の画面を出さない。
  if (RESULT_PATH.test(pathname)) {
    return <main className="min-h-dvh bg-background" aria-busy="true" />;
  }

  // 日本語は専用の画面 (行き先を3つ並べる)。ほかの言語は今までの画面。
  if (locale === "ja") return <NotFoundScreenJa pathname={pathname} />;

  return (
    <main
      lang={locale}
      className="flex min-h-dvh flex-col items-center justify-center bg-gradient-to-b from-pink-50 to-white px-5 py-10"
    >
      <div className="max-w-md text-center">
        {/* Native fallback avoids downloading the router/image widgets for recovery. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={recoveryImage.src}
          alt=""
          width={144}
          height={144}
          className="mx-auto mb-6 h-32 w-32 object-contain"
        />
        <p className="mb-2 text-5xl font-extrabold text-pink-500">404</p>
        <h1 className="mb-2 text-xl font-bold text-foreground">{copy.title}</h1>
        <p className="mb-8 text-sm leading-relaxed text-muted">{copy.description}</p>
        <a
          href={copy.homeHref}
          className="inline-block rounded-full bg-primary-gradient px-8 py-4 text-base font-bold text-white shadow-lg shadow-primary/25 transition-transform hover:scale-[1.02] active:scale-[0.98]"
        >
          {copy.cta}
        </a>
      </div>
    </main>
  );
}
