"use client";

import { useEffect, useState } from "react";
import type { FullAccessTreasureCopy } from "@/components/result/FullAccessTreasure";
import type { FullAccessPerkScreen } from "@/lib/full-access-perk-screen-test";
import { PaywallOverlay } from "@/components/result/PaywallModal";

const CHARACTER_SRC = "/characters/cut/jellyfish_N.webp";

// どこから宝箱を開いたか。主役のカード（いま開けようとしたもの）がこれで変わる。
const ENTRIES = [
  ["love_payoff_card", "本文の鍵: 恋愛の続き"],
  ["career_fit_card", "本文の鍵: 合う働き方"],
  ["moshimo_card", "本文の鍵: もしも"],
  ["friend_raw_answers", "友達の生の回答"],
  ["sticky_bar", "上部バー・ページ末尾のカード"],
  ["nav_locked_hoshiyomi", "下部ナビの鍵: Alice"],
  ["nav_aisho_locked", "下部ナビの鍵: 相性"],
  ["nav_locked_tarot", "下部ナビの鍵: タロット"],
] as const;

// 特典が並び終わったあとも続ける小さな動き（新しい見せ方だけ）。選んだものを html の data-treasure-ambient に書く。
const AMBIENTS = [
  ["tour", "① カードが順に光る→ボタン"],
  ["cta", "② ボタンの光だけ"],
  ["float", "③ カードが浮く"],
  ["twinkle", "④ 値段の星"],
] as const;

// ローカル専用: 計測・Checkoutは実行しない（previewMode）。
export function FullAccessTreasurePreviewClient({
  startAtOffer = false,
  autoOpen = false,
  initialCtaLabel = "",
  initialPerkScreen = "refined",
  initialEntry = "",
  copy,
}: {
  /** 宝箱の画面から自動で開く（見比べ用）。 */
  autoOpen?: boolean;
  /** 値札の画面の文言の差し替え（見比べ用）。 */
  copy?: FullAccessTreasureCopy;
  /** ¥699 の値札の画面を最初から開く（横並びの見比べ用）。 */
  startAtOffer?: boolean;
  initialCtaLabel?: string;
  initialPerkScreen?: FullAccessPerkScreen;
  // 比較ページから入口を選ぶため（URLの ?entry=）。選択肢にない値は無視する。
  initialEntry?: string;
}) {
  const [run, setRun] = useState(0);
  const [open, setOpen] = useState(false);
  // 価格テスト（2026-11-22〜）のどちらの群の値札を見るか。
  const [arm, setArm] = useState<"control" | "test" | "test980" | "test299" | "test1000">(startAtOffer ? "test" : "control");
  const [entry, setEntry] = useState<string>(
    ENTRIES.some(([value]) => value === initialEntry) ? initialEntry : ENTRIES[0][0],
  );
  // 特典の見せ方。spill は新しい見せ方（値札のあと宝箱から特典が飛び出す）、stack は従来。
  const [layout, setLayout] = useState<"spill" | "stack">("spill");
  // 並び終わったあとの動き。off が本番（2026-11-28〜）。on は出し分けで試した動きで、見比べるためだけに残している。
  const [motion, setMotion] = useState<"on" | "off">("off");
  // クーポンが出たあとの進み方。tap が本番（2026-11-30〜）。auto は出し分けで試した「受け取る」を待たずに値下げへ進む動きで、見比べるためだけに残している。
  const [receive, setReceive] = useState<"tap" | "auto">("tap");
  // 本番と同じ特典ルーレットから始め、宝箱も確認できるようにする。
  const [reveal, setReveal] = useState<"treasure" | "roulette">("roulette");
  const [perkScreen, setPerkScreen] = useState(initialPerkScreen);
  // 特典ルーレットの盤（2026-12-11 の見直し）。current が本番、polished は磨いた盤（読みやすい絵＋止めるボタン）。
  const [roulette, setRoulette] = useState<"current" | "polished">("polished");
  // 購入ボタンの文言が空のときは、選んだ値札の画面に合わせる。
  const [ctaLabel, setCtaLabel] = useState<string>(initialCtaLabel);
  const [ambient, setAmbient] = useState<readonly string[]>(["tour", "float", "twinkle"]);
  useEffect(() => {
    document.documentElement.dataset.treasureAmbient = ambient.join(" ");
    return () => {
      delete document.documentElement.dataset.treasureAmbient;
    };
  }, [ambient]);
  function openOverlay(resetCoupon: boolean) {
    if (resetCoupon) {
      try {
        window.sessionStorage.removeItem("torisetsu_full_access_coupon_received");
      } catch {
        /* noop */
      }
    }
    setRun((value) => value + 1);
    setOpen(true);
  }
  // 横並びの見比べ用: クーポンは受け取り済みの扱いにして、値札の画面から開く。
  useEffect(() => {
    if (!startAtOffer) return;
    try {
      window.sessionStorage.setItem("torisetsu_full_access_coupon_received", "1");
    } catch {
      /* noop */
    }
    // 画面が裏にあるとタイマーは大きく遅れるので、タイマーを使わずに開く。
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setRun((value) => value + 1);
      setOpen(true);
    });
    return () => {
      cancelled = true;
    };
  }, [startAtOffer]);
  // 見比べ用: 宝箱の画面から開く（受け取り済みの印は消す）。
  useEffect(() => {
    if (!autoOpen || startAtOffer) return;
    try {
      window.sessionStorage.removeItem("torisetsu_full_access_coupon_received");
    } catch {
      /* noop */
    }
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setArm("test");
      setRun((value) => value + 1);
      setOpen(true);
    });
    return () => {
      cancelled = true;
    };
  }, [autoOpen, startAtOffer]);
  return (
    <main className="min-h-screen bg-[#F5F4FB] px-4 py-10">
      <div className="mx-auto max-w-[420px] space-y-4 text-center">
        <p className="text-[12px] font-black tracking-[0.14em] text-[#9A6A24]">LOCAL PREVIEW</p>
        <h1 className="text-[22px] font-black text-[#2E2E5C]">完全版の宝箱クーポン演出</h1>
        <p className="text-[13px] text-[#66657B]">計測と決済は行いません。</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="値札の額">
          {([["control", "¥1,299 − ¥800 = ¥499"], ["test", "¥1,499 − ¥800 = ¥699"], ["test980", "¥1,980 − ¥1,000 = ¥980"], ["test299", "¥1,299 − ¥1,000 = ¥299"], ["test1000", "¥1,699 − ¥1,000 = ¥699"]] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={arm === value}
              onClick={() => setArm(value)}
              className={`min-w-[45%] flex-1 rounded-full border-2 border-[#2E2E5C] px-3 py-2 text-[12px] font-black ${
                arm === value ? "bg-[#2E2E5C] text-white" : "text-[#2E2E5C]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex gap-2" role="group" aria-label="特典の見せ方">
          {([["spill", "本番: 8つが飛び出す"], ["stack", "以前の見せ方"]] as const).map(([value, label]) => (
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
        <div className="flex gap-2" role="group" aria-label="並び終わったあとの動き（あり・なし）">
          {([["off", "本番: 動きなし"], ["on", "動きあり"]] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={motion === value}
              onClick={() => setMotion(value)}
              className={`flex-1 rounded-full border-2 border-[#7A4FA3] px-3 py-2 text-[12px] font-black ${
                motion === value ? "bg-[#7A4FA3] text-white" : "text-[#7A4FA3]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex gap-2" role="group" aria-label="値札の画面（ABテスト）">
          {([["current", "今の画面（current）"], ["refined", "直した画面（refined）"]] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={perkScreen === value}
              onClick={() => setPerkScreen(value)}
              className={`flex-1 rounded-full border-2 border-[#2E2E5C] px-3 py-2 text-[12px] font-black ${
                perkScreen === value ? "bg-[#2E2E5C] text-white" : "text-[#2E2E5C]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex gap-2" role="group" aria-label="特典ルーレットの盤">
          {([["current", "今の盤"], ["polished", "磨いた盤"]] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={roulette === value}
              onClick={() => setRoulette(value)}
              className={`flex-1 rounded-full border-2 border-[#B8860B] px-3 py-2 text-[12px] font-black ${
                roulette === value ? "bg-[#B8860B] text-white" : "text-[#B8860B]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="購入ボタンの文言">
          {([["", "選んだ画面の文言"], ["完全版を購入する", "完全版を購入する"], ["クーポンで購入に進む", "クーポンで購入に進む"], ["クーポンで購入する", "クーポンで購入する"]] as const).map(([value, label]) => (
            <button
              key={label}
              type="button"
              aria-pressed={ctaLabel === value}
              onClick={() => setCtaLabel(value)}
              className={`flex-1 rounded-full border-2 border-[#2E8A5B] px-3 py-2 text-[12px] font-black ${
                ctaLabel === value ? "bg-[#2E8A5B] text-white" : "text-[#2E8A5B]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex gap-2" role="group" aria-label="クーポンを渡す演出">
          {([["treasure", "宝箱"], ["roulette", "特典ルーレット"]] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={reveal === value}
              onClick={() => setReveal(value)}
              className={`flex-1 rounded-full border-2 border-[#2E2E5C] px-3 py-2 text-[12px] font-black ${
                reveal === value ? "bg-[#2E2E5C] text-white" : "text-[#2E2E5C]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex gap-2" role="group" aria-label="クーポンが出たあとの進み方">
          {([["tap", "本番:「受け取る」"], ["auto", "押さずに進む"]] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={receive === value}
              onClick={() => setReceive(value)}
              className={`flex-1 rounded-full border-2 border-[#B4532A] px-3 py-2 text-[12px] font-black ${
                receive === value ? "bg-[#B4532A] text-white" : "text-[#B4532A]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="text-left">
          <p className="text-[12px] font-black text-[#2E2E5C]">動きありの中身（複数選べます）</p>
          <div className="mt-1 grid grid-cols-2 gap-2" role="group" aria-label="並び終わったあとの動き">
            {AMBIENTS.map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={ambient.includes(value)}
                onClick={() => setAmbient((current) => (current.includes(value) ? current.filter((item) => item !== value) : [...current, value]))}
                className={`rounded-full border-2 border-[#2E8A5B] px-3 py-2 text-[12px] font-black ${
                  ambient.includes(value) ? "bg-[#2E8A5B] text-white" : "text-[#2E8A5B]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <label className="block text-left text-[12px] font-black text-[#2E2E5C]">
          どこから開いたか
          <select
            value={entry}
            onChange={(event) => setEntry(event.target.value)}
            className="mt-1 w-full rounded-xl border-2 border-[#2E2E5C] bg-white px-3 py-2 text-[13px] font-bold text-[#2E2E5C]"
          >
            {ENTRIES.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => openOverlay(true)}
          className="w-full rounded-full bg-[#2E2E5C] px-6 py-4 text-[15px] font-black text-white"
        >
          全ての結果をアンロック（初回）
        </button>
        <button
          type="button"
          onClick={() => openOverlay(false)}
          className="w-full rounded-full border-2 border-[#2E2E5C] px-6 py-3 text-[14px] font-black text-[#2E2E5C]"
        >
          もう一度押す（受け取り済みなら値札から）
        </button>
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
          ctaSource={entry}
          treasurePreviewArm={arm}
          treasurePreviewLayout={layout}
          treasurePreviewMotion={motion}
          treasurePreviewReceive={receive}
          treasurePreviewReveal={reveal}
          treasurePreviewPerkScreen={perkScreen}
          treasurePreviewRoulette={roulette}
          treasurePreviewCtaLabel={ctaLabel || undefined}
          treasurePreviewCopy={copy}
          onClose={() => setOpen(false)}
        />
      )}
    </main>
  );
}
