"use client";

// 自己診断結果ページの「どの章まで読んだか」の目印 (2026-12-01)。
//
// 章の先頭に高さ0の目印を置き、画面に入ったとき (または、すでに通り過ぎていたとき) に1回だけ記録する。
// 恋愛の鍵より後ろの鍵がほとんど押されていない理由 (そこまで読んでいないのか、読んでも押さないのか) を
// 分けるための記録で、見た目と動きは変えない。
//
// 受け口 (DB) はイベント名の許可リストを持ち、知らない名前が1つでも混ざると同じ束の記録ごと捨てる。
// そのため新しい名前は足さず、宝箱の進み具合と同じく paywall_plan_viewed に placement を付けて送る
// (placement: "result_read"。課金カードは inline / modal、宝箱は treasure なので混ざらない)。
// 同じタブ・同じページでは章ごとに1回だけ送る。

import { useEffect, useRef } from "react";
import { track } from "@/lib/track";
import { trackingPageFromPathname } from "@/lib/tracking-page";

/** 章の並び順 (上から)。集計で「どこまで読んだか」を数字で比べられるよう order も送る。 */
export const RESULT_READ_CHAPTERS = [
  "love",
  "career",
  "moshimo",
  "friends",
  "caution",
  "end",
] as const;

export type ResultReadChapter = (typeof RESULT_READ_CHAPTERS)[number];

export function isResultReadChapter(value: string): value is ResultReadChapter {
  return (RESULT_READ_CHAPTERS as readonly string[]).includes(value);
}

interface ResultReadMarkerProps {
  chapter: ResultReadChapter;
  ownerToken?: string | null;
}

export function ResultReadMarker({ chapter, ownerToken }: ResultReadMarkerProps) {
  const ref = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const mountedAt = performance.now();
    const page = trackingPageFromPathname(window.location.pathname);
    const dedupKey = `torisetsu_result_read_${page}_${chapter}`;
    try {
      if (window.sessionStorage.getItem(dedupKey)) return;
    } catch {
      /* sessionStorage 不可でも計測は試みる */
    }

    // 判定の枠を上へ大きく広げ、「画面の下端より上にある」＝読み進んだ、とみなす。
    // 画面に入った瞬間だけを見ると、速いスクロールやボタンで下へ飛んだときに途中の章を取りこぼす。
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        sendOnce();
      },
      { rootMargin: "1000000px 0px 0px 0px" },
    );
    function sendOnce() {
      try {
        if (window.sessionStorage.getItem(dedupKey)) return;
        window.sessionStorage.setItem(dedupKey, "1");
      } catch {
        /* sessionStorage 不可でも計測は試みる */
      }
      track("paywall_plan_viewed", {
        ownerToken: ownerToken ?? null,
        metadata: {
          page,
          placement: "result_read",
          step: "chapter",
          chapter,
          order: RESULT_READ_CHAPTERS.indexOf(chapter) + 1,
          elapsed_ms: Math.round(performance.now() - mountedAt),
        },
      });
    }
    observer.observe(el);
    return () => observer.disconnect();
  }, [chapter, ownerToken]);

  return <span ref={ref} aria-hidden="true" className="block h-0 w-0" />;
}
