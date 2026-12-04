"use client";

import { useEffect, useState } from "react";

// ローカル専用: 値札の画面の文言を、スマホの大きさで横に並べて見比べる（2026-12-01）。
// それぞれの枠は見本ページ（/dev/full-access-treasure-preview?…）をそのまま読み込んでいる。計測と決済は行わない。
// 恋愛の続きの鍵から開いた場合（¥1,499 − ¥800 = ¥699）の画面。
//
// 読める量の数字は、全32タイプの結果ページを課金後と未課金で読み比べて数えた値（2026-12-01）:
// 鍵の後ろの本文は 7,412〜8,181字（中央値 7,918字）。どのタイプでも言える値として「7,000字以上」と書く。
// 2026-12-01 に本人が選んだ文言は本番の定義に入っているので、「採用」の枠は URL の差し替えなしで見せる。
type Candidate = { label: string; note: string; query: string };
type Group = { title: string; candidates: readonly Candidate[] };

const q = (params: Record<string, string>) => new URLSearchParams(params).toString();

// 2026-12-01 までの本番の文言（「以前」の枠で見せるため、URL で差し戻す）。
const BEFORE = {
  hero: "ほかの8セクションも、ぜんぶ読めます",
  book: "専用の\\n電子書籍",
  friends: "友達診断の\\n結果",
  guarantee: "買い切り・30日間の返金保証つき",
  report: "分析\\nレポート",
  chat: "Aliceと\\nチャット",
  order: "book,chat,fortune,aisho,friends,report",
};

const GROUPS: readonly Group[] = [
  {
    title: "1. 読める量（先頭のカードの2行目）と電子書籍の名前",
    candidates: [
      { label: "以前", note: "ほかの8セクションも／専用の電子書籍", query: q({ offer: "1", ...BEFORE }) },
      { label: "採用（今の作業）", note: "全9章・7,000字以上が、ぜんぶ読めます／あなた専用の電子書籍", query: q({ offer: "1" }) },
      {
        label: "言い換え1",
        note: "「章」を使わない：9つの続き・7,000字以上",
        query: q({ offer: "1", hero: "9つの続き・7,000字以上が、ぜんぶ読めます" }),
      },
      {
        label: "言い換え2",
        note: "「章」を使わない：鍵つきの9か所・7,000字以上",
        query: q({ offer: "1", hero: "鍵つきの9か所・7,000字以上が読めます" }),
      },
    ],
  },
  {
    title: "2. 購入ボタンの下と友達診断の名前、信頼の1行の出し分け",
    candidates: [
      { label: "以前", note: "買い切り・30日間の返金保証つき／友達診断の結果", query: q({ offer: "1", ...BEFORE }) },
      { label: "採用・出し分け show", note: "買い切り（月額なし）／2人目以降の友達診断／信頼の1行あり", query: q({ offer: "1" }) },
      { label: "採用・出し分け hide", note: "同じ文言で、信頼の1行なし", query: q({ offer: "1", trust: "0" }) },
    ],
  },
  {
    title: "3. 名前と並び（他己分析レポート・占い師Aliceに悩み相談・並び1は採用済み）",
    candidates: [
      { label: "以前", note: "分析レポート／Aliceとチャット／以前の並び", query: q({ offer: "1", ...BEFORE }) },
      { label: "採用（今の作業）", note: "友達診断→友達の生の回答→他己分析レポート→電子書籍→占い師Aliceに悩み相談→占い→相性", query: q({ offer: "1" }) },
    ],
  },
];

const FRAME_WIDTH = 375;
const FRAME_HEIGHT = 812;
const GAP = 16;

export function CopyCompareClient() {
  const [scale, setScale] = useState(0.5);
  useEffect(() => {
    const fit = () => {
      const columns = window.innerWidth < 700 ? 2 : 4;
      const byWidth = (window.innerWidth - 56 - GAP * (columns - 1)) / (FRAME_WIDTH * columns);
      setScale(Math.max(0.3, Math.min(1, byWidth)));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  return (
    <main className="min-h-screen bg-[#F5F4FB] px-4 py-4">
      <h1 className="text-center text-[16px] font-black text-[#2E2E5C]">値札の画面の文言の見比べ</h1>
      {GROUPS.map((group) => (
        <section key={group.title} className="mt-6">
          <h2 className="mb-3 text-center text-[14px] font-black text-[#2E2E5C]">{group.title}</h2>
          <div className="flex flex-wrap justify-center" style={{ gap: GAP }}>
            {group.candidates.map(({ label, note, query }) => (
              <figure key={label + query} style={{ width: FRAME_WIDTH * scale }}>
                <figcaption className="mb-2 min-h-[3.2em] text-center text-[12px] font-black leading-tight text-[#2E2E5C]">
                  {label}
                  <br />
                  <span className="font-bold text-[#66657B]">{note}</span>
                </figcaption>
                <div style={{ width: FRAME_WIDTH * scale, height: FRAME_HEIGHT * scale }}>
                  <iframe
                    title={`${label} ${note}`}
                    src={`/dev/full-access-treasure-preview?${query}`}
                    width={FRAME_WIDTH}
                    height={FRAME_HEIGHT}
                    className="rounded-[28px] border-4 border-[#2E2E5C] bg-white"
                    style={{ transform: `scale(${scale})`, transformOrigin: "top left" }}
                  />
                </div>
              </figure>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
