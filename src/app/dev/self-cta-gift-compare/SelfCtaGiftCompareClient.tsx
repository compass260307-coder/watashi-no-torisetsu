"use client";

import { useEffect, useRef, useState } from "react";

// ローカル専用: 自己診断結果ページ（未課金の見本）を2つ並べ、同じ鍵のカードの位置まで一緒に送って見比べる（2026-12-01）。
// 左から 今の見せ方（鍵・「今すぐアクセス」）、折衷型（?ctaStyle=unlock）、プレゼント型（?ctaStyle=gift）。lib/lock-cta-style.ts。計測と決済は行わない。
const STYLES = [
  { key: "lock", label: "いま（鍵）" },
  { key: "unlock", label: "折衷型（特典で解除）" },
  { key: "gift", label: "プレゼント型" },
] as const;

// 日本語の結果ページの上から順の鍵のカード（class="result-themed-lock-card"）。
const SPOTS = [
  { index: -1, label: "上部バー" },
  { index: 0, label: "恋愛の続き" },
  { index: 1, label: "恋人の本音" },
  { index: 2, label: "合う働き方" },
  { index: 3, label: "職場の人間関係" },
  { index: 4, label: "もしも" },
  { index: 5, label: "誤解されやすい点" },
  { index: 6, label: "周りの人の本音" },
  { index: 7, label: "シーン別" },
  { index: 8, label: "残りの注意点" },
] as const;

const TYPES = ["sparkle-dolphin__N", "earnest-elephant__N", "fantasy-cat__R", "brisk-tiger__R"] as const;

const FRAME_WIDTH = 375;
const FRAME_HEIGHT = 812;
const GAP = 24;

export function SelfCtaGiftCompareClient() {
  const [scale, setScale] = useState(0.7);
  const [type, setType] = useState<string>(TYPES[0]);
  const [spot, setSpot] = useState<number>(1);
  const frames = useRef<(HTMLIFrameElement | null)[]>([]);

  useEffect(() => {
    const fit = () => {
      const byWidth = (window.innerWidth - 48 - GAP * (STYLES.length - 1)) / (FRAME_WIDTH * STYLES.length);
      const byHeight = (window.innerHeight - 150) / FRAME_HEIGHT;
      setScale(Math.max(0.35, Math.min(1, byWidth, byHeight)));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  function goTo(index: number) {
    for (const frame of frames.current) {
      const doc = frame?.contentDocument;
      if (!doc) continue;
      if (index < 0) {
        frame.contentWindow?.scrollTo({ top: 0 });
        continue;
      }
      const cards = doc.querySelectorAll(".result-themed-lock-card");
      cards[index]?.scrollIntoView({ block: "center" });
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => goTo(spot), 2500);
    return () => window.clearTimeout(timer);
  }, [spot, type]);

  return (
    <main className="min-h-screen bg-[#F5F4FB] px-4 py-4">
      <h1 className="text-center text-[16px] font-black text-[#2E2E5C]">鍵のカードの見比べ（いま／折衷型／プレゼント型）</h1>
      <div className="mx-auto mt-3 flex max-w-[900px] flex-wrap justify-center gap-2">
        {SPOTS.map(({ index, label }) => (
          <button
            key={index}
            type="button"
            aria-pressed={spot === index}
            onClick={() => {
              setSpot(index);
              goTo(index);
            }}
            className={`rounded-full border-2 border-[#2E2E5C] px-3 py-1.5 text-[12px] font-black ${
              spot === index ? "bg-[#2E2E5C] text-white" : "text-[#2E2E5C]"
            }`}
          >
            {label}
          </button>
        ))}
        <select
          value={type}
          onChange={(event) => setType(event.target.value)}
          className="rounded-full border-2 border-[#2E2E5C] px-3 py-1.5 text-[12px] font-black text-[#2E2E5C]"
          aria-label="タイプ"
        >
          {TYPES.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </div>
      <div className="mt-4 flex flex-wrap justify-center" style={{ gap: GAP }}>
        {STYLES.map(({ key, label }, i) => (
          <figure key={key} style={{ width: FRAME_WIDTH * scale }}>
            <figcaption className="mb-2 text-center text-[13px] font-black text-[#2E2E5C]">{label}</figcaption>
            <div style={{ width: FRAME_WIDTH * scale, height: FRAME_HEIGHT * scale }}>
              <iframe
                ref={(el) => {
                  frames.current[i] = el;
                }}
                title={label}
                src={`/me/x?previewType=${encodeURIComponent(type)}&previewLock=1${key === "lock" ? "" : `&ctaStyle=${key}`}`}
                width={FRAME_WIDTH}
                height={FRAME_HEIGHT}
                onLoad={() => window.setTimeout(() => goTo(spot), 1500)}
                className="rounded-[28px] border-4 border-[#2E2E5C] bg-white"
                style={{ transform: `scale(${scale})`, transformOrigin: "top left" }}
              />
            </div>
          </figure>
        ))}
      </div>
    </main>
  );
}
