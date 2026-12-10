import Image from "next/image";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

// ローカル専用: 「友達の目に映るあなた」のカードを、今の形と案で横に並べて見比べる (2026-12-10)。
// 賢者の実際の値を固定で入れている。
const navy = "#2E2E5C";
const pink = "#EC6F9B";
const TOP = [
  { name: "先導者", pct: 16, img: "/characters/v3/dolphin_R.webp" },
  { name: "寄添者", pct: 14, img: "/characters/v3/jellyfish_N.webp" },
  { name: "アテンダント", pct: 13, img: "/characters/v3/rabbit_N.webp" },
];
const HEADLINE = "まだ見せていない一面を持つタイプ";
const NOTE = "友達の回答で「賢者」だったのは1%。友達もまだ知らない一面が、たくさんありそうです。";
const SOURCE = "あなたと同じ賢者の人について、友達が答えた約220件の回答から";
const GAPS = ["友達には『現実をしっかり見られる人』と映りやすい", "友達には『自分の考えを言葉にできる人』と映りやすい"];
const card = "rounded-2xl border border-[#2E2E5C]/10 bg-white p-4 shadow-[0_2px_10px_rgba(42,58,92,0.08)]";
const caption = "text-[13px] leading-snug text-[#66657B]";

function Frame({ label, note, title = "友達の目に映るあなた", children }: { label: string; note: string; title?: string; children: ReactNode }) {
  return (
    <div className="w-[390px] shrink-0">
      <p className="mb-1 text-[15px] font-black text-[#14161b]">{label}</p>
      <p className="mb-3 min-h-[56px] text-[13px] leading-snug text-[#54565d]">{note}</p>
      <div className="rounded-3xl bg-[#F7F6FB] p-4">
        <h4 className="mb-2.5 text-[18px] font-black" style={{ color: navy }}>{title}</h4>
        {children}
      </div>
    </div>
  );
}

export default function FriendViewComparePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="min-h-screen bg-white p-6 text-[#2E2E5C]">
      <p className="mb-4 text-[13px] text-[#54565d]">ローカル専用の見比べページ。数字は賢者の実際の値。</p>
      <div className="flex gap-6 overflow-x-auto pb-6">
        <Frame label="今の形" note="出どころの文、見出し、説明、タイプ3つの表、よくある見られ方2つ。5つの要素が1枚に入っている。">
          <div className={card}>
            <p className="text-[16px] leading-relaxed">{SOURCE}</p>
            <p className="mt-3 text-[24px] font-black leading-tight" style={{ color: pink }}>{HEADLINE}</p>
            <p className="mt-2 text-[16px] leading-relaxed">{NOTE}</p>
            <h5 className="mt-5 font-black">友達から見られやすいタイプ</h5>
            <p className={caption}>友達の回答で多かったタイプと、その割合</p>
            <ul className="divide-y divide-[#2E2E5C]/10">
              {TOP.map((p) => (
                <li key={p.name} className="flex items-center gap-2 py-2">
                  <Image src={p.img} width={40} height={40} alt="" />
                  <span className="flex-1 text-[14px] font-bold">{p.name}</span>
                  <strong>{p.pct}%</strong>
                </li>
              ))}
            </ul>
            <h5 className="mt-4 border-t border-[#2E2E5C]/10 pt-4 font-black">同じタイプによくある見られ方</h5>
            <ul className="mt-2 space-y-2">
              {GAPS.map((g) => <li key={g} className="flex gap-2 text-[16px]"><span className="text-[#E2A92B]">✦</span>{g}</li>)}
            </ul>
          </div>
        </Frame>

        <Frame label="案J 文から書き直す" title="友達からは、どのタイプに見える？"
          note="見出しを問いにして、カードはその答えだけ。「誰の友達の話か」を最初に言う。上から順に読めば分かる1本の流れにする。">
          <div className={card}>
            <p className="text-[15px] font-bold leading-snug text-[#66657B]">賢者の人を、友達が診断すると</p>
            <ul className="mt-3 space-y-3">
              {TOP.map((p, i) => (
                <li key={p.name} className="flex items-center gap-3">
                  <Image src={p.img} width={56} height={56} alt="" className="shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-baseline justify-between"><span className="text-[15px] font-black">{p.name}</span><strong className="text-[18px] font-black" style={i === 0 ? { color: pink } : undefined}>{p.pct}%</strong></p>
                    <div className="mt-1 h-2.5 rounded-full bg-[#2E2E5C]/8"><div className="h-full rounded-full" style={{ width: `${(p.pct / TOP[0].pct) * 100}%`, background: i === 0 ? pink : "#BDB4EA" }} /></div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-4 rounded-xl bg-[#FFF8EC] px-3 py-3">
              <p className="flex items-baseline justify-between gap-2">
                <span className="text-[15px] font-black">友達からも「賢者」に見えた人は</span>
                <strong className="text-[26px] font-black leading-none" style={{ color: pink }}>1%</strong>
              </p>
              <p className="mt-1.5 text-[15px] leading-relaxed">友達がまだ知らない一面が、たくさんありそうです。</p>
            </div>
            <p className={`mt-3 ${caption}`}>賢者の人の友達の回答、約220件から。あなたの友達の回答ではありません。</p>
          </div>
        </Frame>

        <Frame label="案G 1位だけを大きく" note="相性のカードと同じ作り。左に「友達にいちばん多く見られるタイプ」、右に%、まん中に絵。下の帯に見出しの一言。ほかは出さない。">
          <div className="overflow-hidden rounded-2xl border border-[#2E2E5C]/10 bg-white shadow-[0_2px_10px_rgba(42,58,92,0.08)]">
            <div className="flex items-center justify-between gap-3 px-4 pt-4">
              <p>
                <span className="block text-[12px] font-bold text-[#66657B]">いちばん多く見られるのは</span>
                <strong className="text-[30px] font-black leading-tight">{TOP[0].name}</strong>
              </p>
              <span className="text-[40px] font-black leading-none" style={{ color: pink }}>{TOP[0].pct}<span className="text-[20px]">%</span></span>
            </div>
            <Image src={TOP[0].img} width={400} height={400} alt="" className="mx-auto my-3 size-[190px] rounded-2xl" />
            <p className="px-4 py-3 text-center text-[16px] font-black text-white" style={{ background: navy }}>{HEADLINE}</p>
          </div>
        </Frame>

        <Frame label="案H 一言＋棒3本" note="見出しの一言を上に。タイプ3つは表ではなく棒で、ひと目で比べられるようにする。小見出し・説明・よくある見られ方は出さない。出どころは下に小さく。">
          <div className={card}>
            <p className="text-[24px] font-black leading-tight" style={{ color: pink }}>{HEADLINE}</p>
            <ul className="mt-4 space-y-3">
              {TOP.map((p, i) => (
                <li key={p.name} className="flex items-center gap-3">
                  <Image src={p.img} width={56} height={56} alt="" className="shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-baseline justify-between"><span className="text-[15px] font-black">{p.name}</span><strong className="text-[18px] font-black" style={i === 0 ? { color: pink } : undefined}>{p.pct}%</strong></p>
                    <div className="mt-1 h-2.5 rounded-full bg-[#2E2E5C]/8"><div className="h-full rounded-full" style={{ width: `${(p.pct / TOP[0].pct) * 100}%`, background: i === 0 ? pink : "#BDB4EA" }} /></div>
                  </div>
                </li>
              ))}
            </ul>
            <p className={`mt-4 ${caption}`}>同じ賢者の人について、友達が答えた約220件の回答から</p>
          </div>
        </Frame>

        <Frame label="案I 2枚に分ける" note="中身は減らさず、1枚に1つの話にする。1枚目は一言と説明、2枚目はタイプ3つ。よくある見られ方は出さない。">
          <div className="space-y-3">
            <div className={card}>
              <p className="text-[24px] font-black leading-tight" style={{ color: pink }}>{HEADLINE}</p>
              <p className="mt-2 text-[16px] leading-relaxed">{NOTE}</p>
            </div>
            <div className={card}>
              <h5 className="font-black">友達から見られやすいタイプ</h5>
              <ul className="mt-1 divide-y divide-[#2E2E5C]/10">
                {TOP.map((p) => (
                  <li key={p.name} className="flex items-center gap-3 py-2">
                    <Image src={p.img} width={48} height={48} alt="" className="rounded-xl" />
                    <span className="flex-1 text-[15px] font-bold">{p.name}</span>
                    <strong className="text-[18px]">{p.pct}%</strong>
                  </li>
                ))}
              </ul>
              <p className={`mt-2 ${caption}`}>同じ賢者の人について、友達が答えた約220件の回答から</p>
            </div>
          </div>
        </Frame>
      </div>
    </main>
  );
}
