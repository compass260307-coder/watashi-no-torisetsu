import Image from "next/image";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { thirtyTwoColor } from "@/lib/thirty-two-types";

// ローカル専用: 「あなたと相性の一番良い人は...」のカードを、今の形と案で横に並べて見比べる (2026-12-10)。
// 賢者 × 先導者の実際の数字 (17,400人・67人に1人・相性95%) を固定で入れている。
const PAIR = "/result-upgrade/best-match/quiet-owl__R.webp";
const NAME = "先導者";
const PEOPLE = "17,400人";
const ONE_IN = "67人に1人";
const navy = "#2E2E5C";
const pink = "#EC6F9B";
const gold = "#E2A92B";

function Frame({ label, note, children }: { label: string; note: string; children: ReactNode }) {
  return (
    <div className="w-[390px] shrink-0">
      <p className="mb-1 text-[15px] font-black text-[#14161b]">{label}</p>
      <p className="mb-3 min-h-[40px] text-[13px] leading-snug text-[#54565d]">{note}</p>
      <div className="rounded-3xl bg-[#F7F6FB] p-4">
        <h4 className="mb-2.5 text-[18px] font-black" style={{ color: navy }}>あなたと相性の一番良い人は...</h4>
        {children}
      </div>
    </div>
  );
}

function Pair({ className = "" }: { className?: string }) {
  return <Image src={PAIR} alt="" width={1200} height={800} sizes="360px" className={`mx-auto h-auto w-full ${className}`} />;
}

export default function BestMatchComparePage() {
  if (process.env.NODE_ENV === "production") notFound();
  const mine = thirtyTwoColor("quiet-owl__R");
  const theirs = thirtyTwoColor("sparkle-dolphin__R");
  const card = "rounded-2xl border border-[#2E2E5C]/10 p-4 shadow-[0_2px_10px_rgba(42,58,92,0.08)]";
  return (
    <main className="min-h-screen bg-white p-6 text-[#2E2E5C]">
      <p className="mb-4 text-[13px] text-[#54565d]">ローカル専用の見比べページ。数字は賢者 × 先導者の実際の値。</p>
      <div className="flex gap-6 overflow-x-auto pb-6">
        <Frame label="今の形" note="白いカード。左に名前、右に人数、下に絵。">
          <div className={`${card} bg-white`}>
            <p className="flex items-baseline justify-between gap-x-4">
              <strong className="text-[30px] font-black leading-tight">{NAME}</strong>
              <span className="text-[36px] font-black leading-tight" style={{ color: pink }}>{PEOPLE}</span>
            </p>
            <p className="text-right text-[13px] text-[#66657B]">{ONE_IN}</p>
            <Pair className="mt-2" />
          </div>
        </Frame>

        <Frame label="案A 発表する" note="2人の色のグラデーション。金のリボンで「運命級の相性」。名前を絵の下で大きく発表。">
          <div className={`${card} relative overflow-hidden text-center`}
            style={{ background: `linear-gradient(135deg, ${mine}33 0%, #ffffff 45%, ${theirs}33 100%)` }}>
            <span className="inline-block rounded-full px-4 py-1 text-[13px] font-black text-white" style={{ background: gold }}>✦ 運命級の相性 ✦</span>
            <Pair className="mt-1" />
            <p className="-mt-1 text-[38px] font-black leading-tight">{NAME}</p>
            <div className="mx-auto mt-3 flex max-w-[320px] items-center justify-center gap-3 rounded-full bg-white/90 px-4 py-2 shadow-[0_1px_6px_rgba(42,58,92,0.12)]">
              <span className="text-[13px] font-bold text-[#66657B]">116万人の中に</span>
              <strong className="text-[24px] font-black leading-none" style={{ color: pink }}>{PEOPLE}</strong>
            </div>
            <p className="mt-1.5 text-[13px] font-bold text-[#66657B]">{ONE_IN}</p>
          </div>
        </Frame>

        <Frame label="案B 相性の点を見せる" note="相性95%と星5つを主役に。人数は下の濃い帯にまとめる。">
          <div className={`${card} overflow-hidden bg-white !p-0`}>
            <div className="flex items-center justify-between gap-3 px-4 pt-4">
              <strong className="text-[30px] font-black leading-tight">{NAME}</strong>
              <p className="text-right leading-none">
                <span className="block text-[12px] font-bold text-[#66657B]">相性</span>
                <span className="text-[40px] font-black leading-none" style={{ color: pink }}>95<span className="text-[20px]">%</span></span>
                <span className="block text-[14px] tracking-[0.1em]" style={{ color: gold }}>★★★★★</span>
              </p>
            </div>
            <Pair className="px-4" />
            <div className="mt-1 flex items-baseline justify-center gap-3 px-4 py-3 text-white" style={{ background: navy }}>
              <span className="text-[13px] font-bold opacity-80">116万人の中に</span>
              <strong className="text-[26px] font-black leading-none">{PEOPLE}</strong>
              <span className="text-[13px] font-bold opacity-80">{ONE_IN}</span>
            </div>
          </div>
        </Frame>

        <Frame label="案C めずらしさを見せる" note="67個の点のうち1つだけ光らせて、「67人に1人」を目で分かるようにする。">
          <div className={`${card} bg-white text-center`}>
            <Pair />
            <p className="text-[34px] font-black leading-tight">{NAME}</p>
            <div className="mx-auto mt-3 grid w-fit grid-cols-[repeat(17,1fr)] gap-1.5">
              {Array.from({ length: 67 }, (_, i) => (
                <span key={i} className="size-3 rounded-full" style={i === 40
                  ? { background: pink, boxShadow: `0 0 0 3px ${pink}33` } : { background: "#BDB4EA80" }} />
              ))}
            </div>
            <p className="mt-3 text-[15px] font-black">出会えるのは、<span style={{ color: pink }}>{ONE_IN}</span></p>
            <p className="text-[13px] text-[#66657B]">116万人の中に {PEOPLE}</p>
          </div>
        </Frame>
      </div>
    </main>
  );
}
