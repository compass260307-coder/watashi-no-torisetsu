// /tako ⑤「あなたも気づいていない、あなたの良いところ」(日本語のみ・2026-12-07)。
//
// 4つの窓のジョハリ (JohariWindow) を、日本語版ではこれに置き換えた。ジョハリの「盲点の窓」だけを取り出し、
// 自分の診断より友達のほうが強く感じていた持ち味を、良いところとして最大3つ、鍵なしで全部見せる。
// 背景: SSR (読み手6人) で、4つの窓は「文字が多い・ふわっとしている」と読まれ総合 2.71。
//   この形 (鍵なし・3つ) は 3.26 で最も高く、鍵つきの案は「焦らし」と読まれて2人目の招待に向かなかった
//   (~/claude-shared/docs/ssr-torisetsu/runs/2026-12-07-tako-blind-good)。
// 1人目の友達のシートは未購入でも鍵なし (2人目以降のシートは描画しない) ので、特典の範囲は変わらない。
//
// 選び方: 自分と友達の見え方の差が GAP 以上の軸を、差が大きい順に最大3つ。足りなければ SOFT_GAP 以上で足す。
//   それも無ければ、差がいちばん大きい軸を1つだけ出す (差が0なら何も出さない)。
//   友達のほうが低く見ていた軸は、反対側の持ち味 (例: 神経症傾向が低い = 落ち着き) として出す。
//   どちらの向きでも、棒は「その持ち味の強さ」に直すので、いつも友達の棒のほうが長くなる。
// 根拠の1問 (友達の生の回答) は出さない: 未購入で見せる生の回答の数を変えることになるため。

import { buildDimensionGaps, type BigFiveScores } from "@/lib/perception-analysis";
import type { BigFiveDimension } from "@/lib/types";
const GAP = 15;
const SOFT_GAP = 10;
const MAX_ITEMS = 3;

type Pole = "high" | "low";

const POINTS: Record<BigFiveDimension, Record<Pole, { title: string; trait: string; body: string }>> = {
  O: {
    high: {
      title: "隠れきれてない好奇心",
      trait: "好奇心",
      body: "自分では「普通のこと」のつもりでも、{v}の目にはあなたの好奇心がキラキラ映っています。新しい話題や面白いものを見つけてくる姿が、一緒にいる時間を飽きさせません。",
    },
    low: {
      title: "通なこだわり",
      trait: "こだわり",
      body: "流行に飛びつかず、自分の定番をじっくり味わうところを、{v}はあなたらしさとして見ています。選ぶものにブレがないから、「この人のおすすめなら」と信頼されています。",
    },
  },
  C: {
    high: {
      title: "思った以上のしっかり者",
      trait: "しっかりさ",
      body: "「この人、ほんとにちゃんとしてる」と、{v}の中でのあなたは自分の想像以上です。自分では当たり前にやっていることが、外からは努力と誠実さに見えています。",
    },
    low: {
      title: "いい脱力感",
      trait: "ゆとり",
      body: "きっちりしすぎない力の抜け具合が、{v}にはいい味として映っています。あなたといると肩の力が抜けて、一緒にいる時間の空気がゆるみます。",
    },
  },
  E: {
    high: {
      title: "無自覚ムードメーカー",
      trait: "明るさ",
      body: "自分では控えめにしているつもりでも、{v}には、あなたは場を明るくする人に見えています。何気ないひと言や笑い方が、思っている以上に空気を変えています。",
    },
    low: {
      title: "安心の聞き役",
      trait: "聞き上手さ",
      body: "がやがや前に出るより、じっくり話を聞いてくれる人。{v}は、あなたの前だと話しやすいと感じています。騒がしくないのに存在感がある人は、実は多くありません。",
    },
  },
  A: {
    high: {
      title: "気づかれてるやさしさ",
      trait: "やさしさ",
      body: "無意識にやっているさりげない気づかいは、{v}にぜんぶ届いています。本人が「そんなことしたっけ」と忘れるくらい自然だからこそ、受け取った側の記憶にはしっかり残っています。",
    },
    low: {
      title: "ブレない人",
      trait: "自分軸",
      body: "まわりに流されない自分軸を、{v}は頼もしく見ています。合わせすぎない距離感があるから、「この人は本音で話してくれる」と信頼されています。",
    },
  },
  N: {
    high: {
      title: "やさしいアンテナ",
      trait: "感受性",
      body: "人の表情や空気の小さな変化に気づく力を、{v}はちゃんと感じ取っています。同じ景色を見ても人より多くを受け取れるのは、あなたのやさしさの土台です。",
    },
    low: {
      title: "頼れる落ち着き",
      trait: "落ち着き",
      body: "まわりが慌てている場面で、{v}はあなたを頼りにしています。自分では気づいていない、どっしりした強さです。",
    },
  },
};

type Point = {
  key: BigFiveDimension;
  title: string;
  trait: string;
  body: string;
  selfPercent: number;
  friendPercent: number;
};

function pickPoints(self: BigFiveScores, friend: BigFiveScores, viewer: string): Point[] {
  const gaps = buildDimensionGaps(self, friend)
    .map((g) => ({ ...g, diff: g.otherPercent - g.selfPercent }))
    .filter((g) => g.diff !== 0)
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
  let picked = gaps.filter((g) => Math.abs(g.diff) >= GAP).slice(0, MAX_ITEMS);
  if (picked.length < MAX_ITEMS) {
    picked = gaps.filter((g) => Math.abs(g.diff) >= SOFT_GAP).slice(0, MAX_ITEMS);
  }
  if (picked.length === 0) picked = gaps.slice(0, 1);
  return picked.map((g) => {
    const pole: Pole = g.diff > 0 ? "high" : "low";
    const point = POINTS[g.key][pole];
    return {
      key: g.key,
      title: point.title,
      trait: point.trait,
      body: point.body.replace(/\{v\}/g, viewer),
      // 「その持ち味の強さ」に直す (low の向きは反転)。
      selfPercent: pole === "high" ? g.selfPercent : 100 - g.selfPercent,
      friendPercent: pole === "high" ? g.otherPercent : 100 - g.otherPercent,
    };
  });
}

function Bar({ label, percent, strong }: { label: string; percent: number; strong?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className={`w-[5.5em] flex-shrink-0 truncate text-[12px] font-bold ${strong ? "text-[#5B5BEF]" : "text-[#8A8AA3]"}`}>
        {label}
      </span>
      <span className="h-2 flex-1 overflow-hidden rounded-full bg-[#ECEDF7]">
        <span
          className={`block h-full rounded-full ${strong ? "bg-[#5B5BEF]" : "bg-[#B4B7C9]"}`}
          style={{ width: `${Math.max(4, percent)}%` }}
        />
      </span>
      <span className={`w-[3em] flex-shrink-0 text-right text-[13px] font-black ${strong ? "text-[#5B5BEF]" : "text-[#8A8AA3]"}`}>
        {percent}%
      </span>
    </div>
  );
}

export function HiddenGoodPoints({
  selfScores,
  friendScores,
  viewer,
}: {
  selfScores: BigFiveScores;
  friendScores: BigFiveScores;
  /** 「誰から見たか」の表示名 (例 "ゆいさん")。 */
  viewer: string;
}) {
  const points = pickPoints(selfScores, friendScores, viewer);
  if (points.length === 0) return null;
  return (
    <section className="mb-14">
      <div className="mb-4 flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border-[3px] border-[#2E2E5C] text-lg font-black text-[#2E2E5C]"
        >
          5
        </span>
        {/* スマホ幅で「気づいてい/ない」と語の途中で折れないよう、句ごとに折り返さない塊にする。 */}
        <h2 className="text-[30px] font-black leading-tight text-[#2E2E5C] md:text-[36px]">
          <span className="whitespace-nowrap">あなたも</span>
          <span className="whitespace-nowrap">気づいていない、</span>
          <span className="whitespace-nowrap">あなたの良いところ</span>
        </h2>
      </div>
      <p className="body-gothic mb-6 text-[15px] font-normal leading-[1.6] text-[#1A1A1A]">
        自分の診断より、{viewer}のほうが強く感じていたところです。
      </p>
      <ul className="flex flex-col gap-4">
        {points.map((p) => (
          <li
            key={p.key}
            className="rounded-2xl border border-[#2E2E5C]/10 bg-white px-5 py-6 shadow-[0_2px_10px_rgba(42,58,92,0.08)] md:px-7"
          >
            <p className="mb-4 text-[20px] font-black leading-snug text-[#2E2E5C] md:text-[22px]">{p.title}</p>
            {/* 棒は「この持ち味の強さ」(上の②の性格グラフとは向きが逆の軸もあるので、何の強さかを書く)。 */}
            <p className="mb-2 text-[12px] font-bold text-[#8A8AA3]">{p.trait}の強さ</p>
            <div className="mb-4 flex flex-col gap-2" aria-label={`${p.trait}: 自分の診断 ${p.selfPercent}%、${viewer} ${p.friendPercent}%`}>
              <Bar label="自分の診断" percent={p.selfPercent} />
              <Bar label={viewer} percent={p.friendPercent} strong />
            </div>
            <p className="body-gothic text-[15px] leading-[1.8] text-[#1A1A1A]">{p.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
