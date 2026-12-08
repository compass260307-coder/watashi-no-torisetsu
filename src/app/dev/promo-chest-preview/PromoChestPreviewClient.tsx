"use client";

import { useState } from "react";
import { FullAccessChestCard } from "@/components/result/FullAccessChestCard";
import { PaywallOverlay } from "@/components/result/PaywallModal";
import { fullAccessTreasureLead } from "@/lib/full-access-treasure-lead";

const CHARACTER_SRC = "/characters/cut/jellyfish_N.webp";

// ローカル専用: 自己診断結果ページの末尾に置く宝箱と、押したあとの演出のつながりを見る。
// 計測・Checkoutは実行しない（previewMode）。
export function PromoChestPreviewClient() {
  const [run, setRun] = useState(0);
  const [open, setOpen] = useState(false);
  const [layout, setLayout] = useState<"spill" | "stack">("spill");
  // 小窓に置くもの。roulette は本番の自己診断結果ページ（2026-12-09〜）、chest はそれまでの宝箱。
  const [cardReveal, setCardReveal] = useState<"roulette" | "chest">("roulette");
  // どのページの末尾か。tako は友達診断ページ（見出しが「友達診断してくれた」）。
  const [surface, setSurface] = useState<"self" | "tako">("self");
  function reset() {
    try {
      window.sessionStorage.removeItem("torisetsu_full_access_coupon_received");
    } catch {
      /* noop */
    }
    window.location.reload();
  }
  return (
    <main className="min-h-screen bg-[#F5F4FB]">
      <div className="mx-auto max-w-[460px] space-y-3 px-4 py-8 text-center">
        <p className="text-[12px] font-black tracking-[0.14em] text-[#9A6A24]">LOCAL PREVIEW</p>
        <h1 className="text-[20px] font-black text-[#2E2E5C]">ページ末尾の宝箱</h1>
        <p className="text-[13px] text-[#66657B]">計測と決済は行いません。</p>
        <div className="flex gap-2" role="group" aria-label="特典の見せ方">
          {([["spill", "新: 8つが飛び出す"], ["stack", "従来"]] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={layout === value}
              onClick={() => setLayout(value)}
              className={`flex-1 rounded-full border-2 border-[#9A6A24] px-3 py-2 text-[12px] font-black ${
                layout === value ? "bg-[#9A6A24] text-white" : "text-[#9A6A24]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex gap-2" role="group" aria-label="小窓に置くもの">
          {([["roulette", "新: ルーレットの盤"], ["chest", "今: 宝箱"]] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={cardReveal === value}
              onClick={() => setCardReveal(value)}
              className={`flex-1 rounded-full border-2 border-[#2E2E5C] px-3 py-2 text-[12px] font-black ${
                cardReveal === value ? "bg-[#2E2E5C] text-white" : "text-[#2E2E5C]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex gap-2" role="group" aria-label="ページ">
          {([["self", "自己診断結果ページ"], ["tako", "友達診断ページ"]] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={surface === value}
              onClick={() => setSurface(value)}
              className={`flex-1 rounded-full border-2 border-[#3F7A6A] px-3 py-2 text-[12px] font-black ${
                surface === value ? "bg-[#3F7A6A] text-white" : "text-[#3F7A6A]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={reset}
          className="w-full rounded-full border-2 border-[#2E2E5C] px-6 py-3 text-[14px] font-black text-[#2E2E5C]"
        >
          受け取り前に戻す
        </button>
      </div>
      {/* 本番と同じく、白い帯の中に置く。 */}
      <div className="bg-white px-4 pb-10 pt-6">
        <div className="mx-auto w-full max-w-[460px]">
          <FullAccessChestCard
            key={`${cardReveal}-${surface}`}
            reveal={cardReveal}
            lead={fullAccessTreasureLead(surface)}
            onOpen={() => {
              setRun((value) => value + 1);
              setOpen(true);
            }}
          />
        </div>
      </div>
      {open && (
        <PaywallOverlay
          key={run}
          locale="ja"
          ownerToken="preview"
          imageSrc={CHARACTER_SRC}
          group="sea"
          returnTo="me"
          previewMode
          surface={surface}
          ctaSource={surface === "tako" ? "tako_promo_card" : "promo_chest"}
          treasurePreviewLayout={layout}
          // 押した先は本番と同じ特典ルーレット（全員ルーレット、2026-12-07〜）。
          treasurePreviewReveal="roulette"
          treasureStartOpening
          onClose={() => setOpen(false)}
        />
      )}
    </main>
  );
}
