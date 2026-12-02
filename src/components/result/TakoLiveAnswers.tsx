"use client";

// 友達診断ページ (/tako/[token]) を開いたままでも、新しい友達の回答が画面に出るようにする。
//
// 背景 (2026-12-02 の集計): このページは開いた時点の内容のまま変わらない作りだった。
//   2人目の回答が届いたときにページを開いていた人の一部は、そのあと読み直さず、
//   新しい回答に気づけていなかった。
//
// しくみ:
//   - 見えている間だけ、回答の件数を軽く確かめる (20秒後から、間隔を1.5倍ずつ広げて最大60秒、約10分で止める)。
//   - ほかのアプリやタブから戻ってきたとき・戻るボタンでページが復元されたときは、すぐに確かめ直し、
//     見張りを最初からやり直す。
//   - 件数が増えていたら、サーバーで描き直す (router.refresh。スクロール位置や開いているタブは保たれる)。
//     画面の下に短い案内を出す。
//   - ダイアログ (宝箱・招待カードなど) を開いている間は描き直さず、閉じてから反映する。

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { AppResultLocale } from "@/i18n/result";
import { isTerminalPollResponse, startVisiblePolling } from "@/lib/visible-polling";

const FIRST_DELAY_MS = 20_000;
const FIRST_INTERVAL_MS = 20_000;
const BACKOFF = 1.5;
const MAX_INTERVAL_MS = 60_000;
const MAX_CHECKS = 12;
const DIALOG_RETRY_MS = 5_000;
const ERROR_RETRY_MS = 60_000;
const RETURN_MIN_HIDDEN_MS = 5_000;
const NOTICE_MS = 6_000;

const NOTICE: Record<AppResultLocale, string> = {
  ja: "友達の回答が新しく届きました",
  ko: "친구의 새 답변이 도착했어요",
  en: "A new answer from your friend just arrived",
  id: "Jawaban baru dari temanmu sudah masuk",
};

function dialogOpen(): boolean {
  return document.querySelector('[aria-modal="true"]') !== null;
}

export function TakoLiveAnswers({
  ownerToken,
  initialCount,
  locale = "ja",
  enabled = true,
}: {
  ownerToken: string;
  initialCount: number;
  locale?: AppResultLocale;
  enabled?: boolean;
}) {
  const router = useRouter();
  const known = useRef(initialCount);
  const [notice, setNotice] = useState(false);

  // サーバーで描き直したあとは、ページが表示している件数が新しい値になる。
  useEffect(() => {
    known.current = Math.max(known.current, initialCount);
  }, [initialCount]);

  useEffect(() => {
    if (!enabled || !ownerToken) return;
    let stopPolling: (() => void) | null = null;
    let hiddenAt: number | null = null;

    const check = async (signal: AbortSignal): Promise<number | "terminal" | null> => {
      try {
        const response = await fetch(
          `/api/tako/friend-count?owner_token=${encodeURIComponent(ownerToken)}&known=${known.current}`,
          { cache: "no-store", signal },
        );
        if (isTerminalPollResponse(response)) return "terminal";
        if (!response.ok) return null;
        const body: unknown = await response.json();
        const count = (body as { count?: unknown })?.count;
        return typeof count === "number" && Number.isInteger(count) && count >= 0 ? count : null;
      } catch {
        return null;
      }
    };

    const start = (initialDelay: number) => {
      stopPolling?.();
      let checks = 0;
      let interval = FIRST_INTERVAL_MS;
      stopPolling = startVisiblePolling(async (signal) => {
        checks += 1;
        const count = await check(signal);
        if (signal.aborted || count === "terminal") return false;
        if (count === null) return checks >= MAX_CHECKS ? false : ERROR_RETRY_MS;
        if (count > known.current) {
          if (dialogOpen()) return DIALOG_RETRY_MS;
          known.current = count;
          router.refresh();
          setNotice(true);
        }
        if (checks >= MAX_CHECKS) return false;
        const next = interval;
        interval = Math.min(interval * BACKOFF, MAX_INTERVAL_MS);
        return next;
      }, initialDelay);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        hiddenAt = Date.now();
        return;
      }
      if (hiddenAt !== null && Date.now() - hiddenAt >= RETURN_MIN_HIDDEN_MS) start(0);
      hiddenAt = null;
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) start(0);
    };

    start(FIRST_DELAY_MS);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      stopPolling?.();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [enabled, ownerToken, router]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(false), NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 z-40 flex justify-center px-4 print:hidden"
      style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 88px)" }}
    >
      {notice && (
        <button
          type="button"
          onClick={() => setNotice(false)}
          className="pointer-events-auto rounded-full bg-[#2E2E5C] px-4 py-2.5 text-sm font-bold text-white shadow-[0_6px_18px_rgba(46,46,92,0.28)]"
        >
          {NOTICE[locale]}
        </button>
      )}
    </div>
  );
}
