"use client";

import { useEffect, useState } from "react";

// ローカル専用: 値札の画面の購入ボタンの文言を、スマホの大きさで横に並べて見比べる（2026-11-30）。
// それぞれの枠は見本ページ（?offer=1&cta=文言）をそのまま読み込んでいる。計測と決済は行わない。
const CANDIDATES: readonly { label: string; cta: string }[] = [
  { label: "11/30〜12/9", cta: "完全版を購入する" },
  { label: "本番（12/9 から）", cta: "全ての機能をアンロック" },
  { label: "候補", cta: "クーポンで購入に進む" },
  { label: "候補", cta: "クーポンで購入する" },
];

const FRAME_WIDTH = 375;
const FRAME_HEIGHT = 812;
const GAP = 16;
// 見出しと枠の上の文言の高さ。
const HEADER = 96;

export function CompareClient() {
  // 3つが画面の幅と高さに収まるよう、枠ごと縮める（中身はスマホの幅のまま）。
  const [scale, setScale] = useState(0.5);
  useEffect(() => {
    const fit = () => {
      // 幅が狭いとき（アプリの横の小さな枠など）は2列に折り返し、縦は送って見る。
      const columns = window.innerWidth < 700 ? 2 : CANDIDATES.length;
      const byWidth = (window.innerWidth - 56 - GAP * (columns - 1)) / (FRAME_WIDTH * columns);
      const byHeight = columns < CANDIDATES.length ? 1 : (window.innerHeight - HEADER) / FRAME_HEIGHT;
      setScale(Math.max(0.3, Math.min(1, byWidth, byHeight)));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  return (
    <main className="min-h-screen bg-[#F5F4FB] px-4 py-4">
      <h1 className="text-center text-[16px] font-black text-[#2E2E5C]">購入ボタンの文言の見比べ</h1>
      <div className="mt-3 flex flex-wrap justify-center" style={{ gap: GAP }}>
        {CANDIDATES.map(({ label, cta }) => (
          <figure key={cta} style={{ width: FRAME_WIDTH * scale }}>
            <figcaption className="mb-2 text-center text-[12px] font-black leading-tight text-[#2E2E5C]">
              {label}
              <br />
              {cta}
            </figcaption>
            <div style={{ width: FRAME_WIDTH * scale, height: FRAME_HEIGHT * scale }}>
              <iframe
                title={cta}
                src={`/dev/full-access-treasure-preview?offer=1&cta=${encodeURIComponent(cta)}`}
                width={FRAME_WIDTH}
                height={FRAME_HEIGHT}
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
