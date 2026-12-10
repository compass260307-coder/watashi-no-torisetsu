"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";

/**
 * 「あなたと相性の一番良い人は...」のめくるカード (2026-12-10 本人の案)。
 * 最初は「？」の面。タップすると 1 回だけひっくり返り、相手のカード (children) が出る。
 * 2 つの面を同じマスに重ねるので、めくる前と後でカードの高さは変わらない。
 */
export function BestMatchFlipCard({ silhouette, children }: { silhouette: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const face = "col-start-1 row-start-1 [backface-visibility:hidden]";
  return (
    <div className="[perspective:1400px]">
      <div className={`grid transition-transform duration-700 ease-out [transform-style:preserve-3d] motion-reduce:transition-none ${open ? "[transform:rotateY(180deg)]" : ""}`}>
        <button type="button" onClick={() => setOpen(true)} aria-expanded={open} tabIndex={open ? -1 : 0}
          className={`${face} relative flex flex-col items-center justify-center overflow-hidden rounded-2xl bg-[#2E2E5C] px-4 py-6 text-white shadow-[0_2px_10px_rgba(42,58,92,0.18)] ${open ? "pointer-events-none" : ""}`}>
          {/* 相手の絵を影だけにして、誰かはまだ見せない */}
          <Image src={silhouette} alt="" width={600} height={400} aria-hidden
            className="pointer-events-none absolute inset-0 m-auto h-auto w-[78%] max-w-[380px] opacity-25 [filter:brightness(0)_invert(1)]" />
          <span className="relative text-[96px] font-black leading-none text-[#F6C445] drop-shadow-[0_3px_0_rgba(0,0,0,0.25)]">?</span>
          <span className="relative mt-4 rounded-full bg-white px-5 py-2 text-[15px] font-black text-[#2E2E5C] shadow-[0_2px_0_rgba(0,0,0,0.2)]">タップしてめくる</span>
        </button>
        <div className={`${face} [transform:rotateY(180deg)]`} aria-hidden={!open}>{children}</div>
      </div>
    </div>
  );
}
