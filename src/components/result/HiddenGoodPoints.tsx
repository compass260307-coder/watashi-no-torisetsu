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
      body: "新しいお店や話題を見つけてくるあなたを、{v}はいつも楽しみにしています。あなたが「これ面白いよ」と話すと、{v}も試してみたくなります。自分では普通だと思っている好奇心が、まわりの毎日を少しずつ楽しくしています。",
    },
    low: {
      title: "通なこだわり",
      trait: "こだわり",
      body: "流行に流されず、気に入ったものを長く大切にするところを、{v}は素敵だと感じています。あなたが選ぶお店や持ち物には、いつもちゃんと理由があります。だから{v}は、迷ったときにあなたのおすすめを信じられます。",
    },
  },
  C: {
    high: {
      title: "思った以上のしっかり者",
      trait: "しっかりさ",
      body: "約束の時間や頼まれごとを、あなたはきちんと守ります。自分では当たり前のことでも、{v}はそこにいつも助けられています。「この人に任せれば大丈夫」と、{v}は安心してあなたを頼っています。",
    },
    low: {
      title: "いい脱力感",
      trait: "ゆとり",
      body: "あなたといると、{v}は肩の力を抜いて過ごせます。予定が少し変わっても、あなたは「まあ、いっか」と笑って合わせられます。きっちりしすぎない、ほどよいゆるさがあるから、一緒にいる時間がいつも気楽です。",
    },
  },
  E: {
    high: {
      title: "無自覚ムードメーカー",
      trait: "明るさ",
      body: "あなたが来ると、その場が少し明るくなります。{v}は、あなたのひと言や笑い声に何度も元気をもらっています。自分では控えめなつもりでも、まわりを明るくする力はちゃんと届いています。",
    },
    low: {
      title: "安心の聞き役",
      trait: "聞き上手さ",
      body: "あなたは、相手の話を最後までじっくり聞ける人です。{v}は、あなたの前だと安心して本音を話せます。ゆっくりうなずいてくれるその聞き方に、{v}の気持ちはいつも軽くなっています。",
    },
  },
  A: {
    high: {
      title: "気づかれてるやさしさ",
      trait: "やさしさ",
      body: "あなたは、誰かが困っているとさりげなく手を貸せる人です。そんな小さな気づかいを、{v}はちゃんと見ています。あなたが忘れてしまうくらい自然にやっていることが、{v}にはうれしい思い出として残っています。",
    },
    low: {
      title: "ブレない人",
      trait: "自分軸",
      body: "あなたは、まわりに流されず自分の考えを持っています。{v}は、そんなあなたを頼もしく感じています。意見が違うときも正直に言ってくれるから、{v}はあなたの言葉を信じられます。",
    },
  },
  N: {
    high: {
      title: "やさしいアンテナ",
      trait: "感受性",
      body: "あなたは、人の表情や声の小さな変化によく気づく人です。元気のない日にそっと声をかけてくれるあなたに、{v}は安心しています。人よりたくさんのことを感じ取れるのは、あなたのやさしさそのものです。",
    },
    low: {
      title: "頼れる落ち着き",
      trait: "落ち着き",
      body: "まわりが慌てている場面でも、あなたは落ち着いていられます。{v}は、そんなあなたがそばにいるだけで安心できます。自分では普通にしているつもりでも、その落ち着きが{v}の支えになっています。",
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
        {/* 2026-12-07 本人の指示でタイトルを短くした (旧「あなたも気づいていない、あなたの良いところ」)。 */}
        <h2 className="text-[30px] font-black leading-tight text-[#2E2E5C] md:text-[36px]">
          隠れた良いところ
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
