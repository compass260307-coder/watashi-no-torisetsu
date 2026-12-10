"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";

/**
 * 「あなたと相性の一番良い人は...」「友達からは、どのタイプに見える？」のめくるカード (2026-12-10 本人の案)。
 * 最初は夜空の「？」の面。タップすると 1 回だけひっくり返り、相手のカード (children) が出る。
 * 2 つの面を同じマスに重ねるので、めくる前と後でカードの高さは変わらない。
 */
const navy = "#2E2E5C";
const gold = "#F6C445";

// めくる前の面の動き。動きを減らす設定の人には止める。
const css = `
@keyframes bm-shine { 0% { transform: translateX(-130%) rotate(20deg); } 55%, 100% { transform: translateX(480%) rotate(20deg); } }
@keyframes bm-twinkle { 0%, 100% { opacity: .25; transform: scale(.7); } 50% { opacity: 1; transform: scale(1.15); } }
@keyframes bm-float { 0%, 100% { transform: translateY(0) rotate(-4deg); } 50% { transform: translateY(-8px) rotate(4deg); } }
@keyframes bm-pop { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.06); } }
.bm-shine { animation: bm-shine 2.8s ease-in-out infinite; }
.bm-twinkle { animation: bm-twinkle 1.8s ease-in-out infinite; }
.bm-float { animation: bm-float 2.6s ease-in-out infinite; }
.bm-pop { animation: bm-pop 1.4s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .bm-shine, .bm-twinkle, .bm-float, .bm-pop { animation: none; } .bm-shine { display: none; } }
`;

// 星の位置 (左%, 上%, 大きさpx, 遅れ秒)
const STARS: [number, number, number, number][] = [[8, 12, 18, 0], [86, 10, 14, 0.5], [14, 78, 12, 0.9], [90, 72, 20, 0.3], [48, 6, 10, 1.2], [72, 88, 12, 0.7], [30, 90, 9, 1.5], [4, 46, 11, 1.1], [95, 40, 10, 0.2]];

export function BestMatchFlipCard({ silhouette, shadow, badge = "相性 No.1", children }: { silhouette?: string; shadow?: ReactNode; badge?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const face = "col-start-1 row-start-1 [backface-visibility:hidden]";
  return (
    <div className="[perspective:1400px]">
      <style>{css}</style>
      <div className={`grid transition-transform duration-700 ease-out [transform-style:preserve-3d] motion-reduce:transition-none ${open ? "[transform:rotateY(180deg)]" : ""}`}>
        <button type="button" onClick={() => setOpen(true)} aria-expanded={open} tabIndex={open ? -1 : 0}
          className={`${face} relative flex flex-col items-center justify-center overflow-hidden rounded-2xl px-4 py-6 text-white shadow-[0_2px_10px_rgba(42,58,92,0.18)] ${open ? "pointer-events-none" : ""}`}
          style={{
            background: "radial-gradient(circle at 50% 38%, #6B4FB8 0%, #3A2F7A 45%, #201C4A 100%)",
            boxShadow: `inset 0 0 0 3px ${gold}, inset 0 0 0 7px #201C4A, inset 0 0 0 8px ${gold}88, 0 2px 10px rgba(42,58,92,0.18)`,
          }}>
          {STARS.map(([x, y, s, d], i) => (
            <span key={i} aria-hidden className="bm-twinkle absolute leading-none"
              style={{ left: `${x}%`, top: `${y}%`, fontSize: s, color: gold, animationDelay: `${d}s` }}>✦</span>
          ))}
          {/* 相手の絵を影だけにして、誰かはまだ見せない */}
          {shadow ?? (silhouette && <Image src={silhouette} alt="" width={600} height={400} aria-hidden
            className="pointer-events-none absolute inset-0 m-auto h-auto w-[78%] max-w-[380px] opacity-30 [filter:brightness(0)_invert(1)]" />)}
          <span aria-hidden className="bm-shine absolute inset-y-[-20%] left-0 w-[24%] bg-gradient-to-r from-transparent via-white/35 to-transparent" />
          <span className="relative rounded-full px-3 py-0.5 text-[12px] font-black tracking-[0.2em]" style={{ background: gold, color: navy }}>{badge}</span>
          <span className="bm-float relative mt-1 text-[104px] font-black leading-none"
            style={{ color: gold, textShadow: `0 0 24px ${gold}AA, 0 4px 0 rgba(0,0,0,.25)` }}>?</span>
          <span className="bm-pop relative mt-3 rounded-full bg-white px-5 py-2 text-[15px] font-black shadow-[0_3px_0_rgba(0,0,0,.25)]" style={{ color: navy }}>タップしてめくる</span>
        </button>
        <div className={`${face} [transform:rotateY(180deg)]`} aria-hidden={!open}>{children}</div>
      </div>
    </div>
  );
}
