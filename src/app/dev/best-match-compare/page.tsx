import Image from "next/image";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

// ローカル専用: 「あなたと相性の一番良い人は...」のめくる前の面 (「？」の面) を、今の形と案で横に並べて見比べる (2026-12-10)。
const PAIR = "/result-upgrade/best-match/sparkle-dolphin__R.webp";
const navy = "#2E2E5C";
const gold = "#F6C445";
const pink = "#EC6F9B";

const css = `
@keyframes bm-shine { 0% { transform: translateX(-130%) rotate(20deg); } 55%, 100% { transform: translateX(330%) rotate(20deg); } }
@keyframes bm-twinkle { 0%, 100% { opacity: .25; transform: scale(.7); } 50% { opacity: 1; transform: scale(1.15); } }
@keyframes bm-float { 0%, 100% { transform: translateY(0) rotate(-4deg); } 50% { transform: translateY(-8px) rotate(4deg); } }
@keyframes bm-pop { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.06); } }
.bm-shine { animation: bm-shine 2.8s ease-in-out infinite; }
.bm-twinkle { animation: bm-twinkle 1.8s ease-in-out infinite; }
.bm-float { animation: bm-float 2.6s ease-in-out infinite; }
.bm-pop { animation: bm-pop 1.4s ease-in-out infinite; }
`;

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

function Shadow({ className = "", filter }: { className?: string; filter: string }) {
  return <Image src={PAIR} alt="" width={600} height={400} className={`pointer-events-none absolute inset-0 m-auto h-auto w-[80%] ${className}`} style={{ filter }} />;
}

const STARS: [number, number, number, number][] = [[8, 12, 18, 0], [86, 10, 14, .5], [14, 78, 12, .9], [90, 72, 20, .3], [48, 6, 10, 1.2], [72, 88, 12, .7], [30, 90, 9, 1.5], [4, 46, 11, 1.1], [95, 40, 10, .2]];
function Sparkles({ color }: { color: string }) {
  return <>{STARS.map(([x, y, s, d], i) => (
    <span key={i} className="bm-twinkle absolute leading-none" style={{ left: `${x}%`, top: `${y}%`, fontSize: s, color, animationDelay: `${d}s` }}>✦</span>
  ))}</>;
}

const face = "relative flex h-[330px] flex-col items-center justify-center overflow-hidden rounded-2xl";

export default function BestMatchComparePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="min-h-screen bg-white p-6 text-[#2E2E5C]">
      <style>{css}</style>
      <p className="mb-4 text-[13px] text-[#54565d]">ローカル専用の見比べページ。めくる前の面だけを並べている（ここではタップしてもめくれない）。</p>
      <div className="flex gap-6 overflow-x-auto pb-6">
        <Frame label="今の形" note="紺一色。2人の影と金色の「?」。動きなし。">
          <div className={`${face} text-white`} style={{ background: navy }}>
            <Shadow className="opacity-25" filter="brightness(0) invert(1)" />
            <span className="relative text-[96px] font-black leading-none" style={{ color: gold }}>?</span>
            <span className="relative mt-4 rounded-full bg-white px-5 py-2 text-[15px] font-black" style={{ color: navy }}>タップしてめくる</span>
          </div>
        </Frame>

        <Frame label="案D 夜空のカード" note="紺から紫の夜空。星がまたたき、光がカードを横切る。「?」がふわふわ浮く。金のふち。">
          <div className={`${face} text-white`} style={{ background: `radial-gradient(circle at 50% 38%, #6B4FB8 0%, #3A2F7A 45%, #201C4A 100%)`, boxShadow: `inset 0 0 0 3px ${gold}, inset 0 0 0 7px #201C4A, inset 0 0 0 8px ${gold}88` }}>
            <Sparkles color={gold} />
            <Shadow className="opacity-30" filter="brightness(0) invert(1)" />
            <span className="bm-shine absolute inset-y-[-20%] left-0 w-[28%] bg-gradient-to-r from-transparent via-white/35 to-transparent" />
            <span className="relative rounded-full px-3 py-0.5 text-[12px] font-black tracking-[0.2em]" style={{ background: gold, color: navy }}>相性 No.1</span>
            <span className="bm-float relative mt-1 text-[104px] font-black leading-none" style={{ color: gold, textShadow: `0 0 24px ${gold}AA, 0 4px 0 rgba(0,0,0,.25)` }}>?</span>
            <span className="bm-pop relative mt-3 rounded-full bg-white px-5 py-2 text-[15px] font-black shadow-[0_3px_0_rgba(0,0,0,.25)]" style={{ color: navy }}>タップしてめくる</span>
          </div>
        </Frame>

        <Frame label="案E プレゼントの包み" note="ピンクとクリームの明るい面。リボンをかけた包みに見立てる。影はピンク。">
          <div className={face} style={{ background: `repeating-linear-gradient(45deg, #FFE3EC 0 18px, #FFF4E0 18px 36px)`, boxShadow: `inset 0 0 0 3px ${pink}55` }}>
            <span className="absolute inset-y-0 left-1/2 w-9 -translate-x-1/2" style={{ background: pink }} />
            <span className="absolute inset-x-0 top-[22%] h-9" style={{ background: pink }} />
            <span className="absolute left-1/2 top-[22%] -translate-x-1/2 -translate-y-[45%] text-[58px] leading-none">🎀</span>
            <Sparkles color={gold} />
            <span className="bm-float relative mt-16 flex size-[124px] items-center justify-center rounded-full bg-white text-[84px] font-black leading-none shadow-[0_6px_0_rgba(236,111,155,.35)]" style={{ color: pink }}>?</span>
            <span className="bm-pop relative mt-4 rounded-full px-5 py-2 text-[15px] font-black text-white shadow-[0_3px_0_rgba(0,0,0,.18)]" style={{ background: navy }}>タップしてあける</span>
          </div>
        </Frame>

        <Frame label="案F 影にスポットライト" note="暗い舞台に上から光。2人の影がくっきり立ち、「だれでしょう？」と問いかける。">
          <div className={`${face} text-white`} style={{ background: `radial-gradient(ellipse 60% 75% at 50% 0%, #FFF3C4 0%, #F6C44566 22%, #2E2E5C 62%, #1B1A3A 100%)` }}>
            <Shadow className="!w-[88%] translate-y-5" filter="brightness(0) opacity(.82)" />
            <Sparkles color="#ffffff" />
            <span className="absolute inset-x-0 top-5 text-center text-[18px] font-black tracking-[0.08em]" style={{ color: navy }}>だれでしょう？</span>
            <span className="bm-float relative mt-6 text-[92px] font-black leading-none" style={{ color: gold, textShadow: "0 4px 0 rgba(0,0,0,.35)" }}>?</span>
            <span className="bm-pop relative mt-5 rounded-full px-5 py-2 text-[15px] font-black shadow-[0_3px_0_rgba(0,0,0,.3)]" style={{ background: gold, color: navy }}>タップしてめくる</span>
          </div>
        </Frame>
      </div>
    </main>
  );
}
