// /tako ⑤「自分では気づかないあなた」(日本語のみ)。2026-12-07 本人の指示で「隠れたクセ」から変えた。
//
// 4つの窓のジョハリ (JohariWindow) を、日本語版ではこれに置き換えた (2026-12-07)。ジョハリの「盲点の窓」だけを取り出し、
// 自分の診断と友達の見え方がずれていた軸を見せる。鍵なし。
// 1人目の友達のシートは未購入でも鍵なし (2人目以降のシートは描画しない) ので、特典の範囲は変わらない。
//
// 2026-12-07 本人の指示で、良いところだけの形から、/me の「羨ましいあなたの武器」「嫌われやすい性格」と同じ
//   2つのリスト (緑の丸チェック / 黄色の注意マーク) に分けた。
//   - 良いところ: 友達のほうが強く見ていた向き (開放性・誠実性・外向性・協調性が高い、神経症傾向が低い)。
//   - 誤解されやすいところ: その逆の向き。責める言い方はせず、「〜に見られがち」と、伝わり方のずれとして書く。
//   SSR では、良いところだけ (3.30) より、2つに分けた形 (3.03) のほうが低かった
//   (~/claude-shared/docs/ssr-torisetsu/runs/2026-12-07-tako-good-weak)。それでも本人の判断で入れた。
//
// 選び方:
//   良いところ: 差が GAP 以上を差の大きい順に最大 MAX_GOOD。足りなければ SOFT_GAP 以上で足す。
//     それも無ければ、良い向きで差がいちばん大きい軸を1つ (差が0なら出さない)。
//   誤解されやすいところ: 良いところと同じく、差が GAP 以上を最大 MAX_MISREAD、足りなければ SOFT_GAP 以上で足す。
//     ただし差が SOFT_GAP 未満のずれは出さない (良いところのような「最低1つ」はしない)。
//   2026-12-07 本人の指示で、どちらも最大3つにした (誤解されやすいところは最大2つ・差15以上だけ、だった)。
// 根拠の1問 (友達の生の回答) は出さない: 未購入で見せる生の回答の数を変えることになるため。

import { buildDimensionGaps, type BigFiveScores } from "@/lib/perception-analysis";
import { CheckList, WarnList } from "./PartTwoSections";
import { SmoothImage } from "@/components/ui/SmoothImage";
import type { BigFiveDimension } from "@/lib/types";

const GAP = 15;
const SOFT_GAP = 10;
const MAX_GOOD = 3;
const MAX_MISREAD = 3;

type Item = { title: string; body: string };

// 2026-12-07 本人の指示で、文章を友達診断ページのほかの章 (①〜④) の口調に寄せた:
//   短く言い切る文を混ぜる、生活の場面 (飲み会・終電・いつものお店など) を具体的にする、
//   友達の名前は1つの説明になるべく1回、誤解されやすいところの締めは1つずつ違う行動にする。

/** 友達のほうが強く見ていた向きで出す、良いところ。 */
const GOOD: Record<BigFiveDimension, Item> = {
  O: {
    title: "隠れきれてない好奇心",
    body: "新しいお店、話題の動画、まだ誰も知らないお菓子。あなたの「これ面白いよ」を、{v}はいつも待っています。自分では普通のつもりでも、その好奇心が、ふたりの時間を毎回ちょっと新しくしています。",
  },
  C: {
    title: "思った以上のしっかり者",
    body: "待ち合わせの5分前には着いている。頼まれたことは、言われなくても覚えている。{v}にとって、あなたは「任せれば大丈夫」な人です。当たり前にやっていることほど、ちゃんと見られています。",
  },
  E: {
    title: "無自覚ムードメーカー",
    body: "飲み会でも、ただの帰り道でも、あなたがいると笑いが増えます。{v}は、あなたのひと言に何度も元気をもらっています。控えめなつもりでも、その明るさは隠せていません。",
  },
  A: {
    title: "気づかれてるやさしさ",
    body: "重そうな荷物を持つ。終電を気にしてあげる。話を最後まで聞く。あなたにとっては普通のことを、{v}は全部覚えています。そのやさしさに気づいていないのは、あなただけです。",
  },
  N: {
    title: "頼れる落ち着き",
    body: "電車が止まった。予約が取れていなかった。そんなときも、あなたは慌てません。隣にいる{v}は、それだけでほっとしています。自分では普通のつもりの落ち着きが、いちばんの支えです。",
  },
};

/** 良いところの逆の向きで出す、誤解されやすいところ。 */
const MISREAD: Record<BigFiveDimension, Item> = {
  O: {
    title: "慎重派に見られがち",
    body: "{v}には、あなたが「いつものお店」を選ぶ人に見えています。本当は気になっているのに、口に出す前に飲みこんでいませんか。「それ、気になってた」と言ってみてください。{v}はきっと乗ってきます。",
  },
  C: {
    title: "マイペースに見られがち",
    body: "{v}には、あなたが思っているより、のんびり屋さんに見えています。頭の中では段取りが決まっていても、返事が遅いと外からは見えません。「あとでやるね」のひと言だけで、印象はまるで変わります。",
  },
  E: {
    title: "おとなしく見られがち",
    body: "{v}には、あなたが思っているより静かな人に見えています。楽しんでいても、顔や声に出にくいだけかもしれません。帰り道に「今日楽しかった」と送ってみてください。次の誘いが、ぐっと増えます。",
  },
  A: {
    title: "クールに見られがち",
    body: "{v}には、あなたが思っているより、さっぱりした人に見えています。気づかいはしている。でも、言葉が短くて伝わっていない。「ありがとう、助かった」の一行で、やさしさはちゃんと届きます。",
  },
  N: {
    title: "心配性に見られがち",
    body: "{v}には、あなたが思っているより、気にしやすい人に見えています。小さな不安が、表情や「大丈夫かな」の口ぐせに出ているのかもしれません。それだけ物事を真剣に考えている証拠です。不安な日は、そのまま話してみてください。",
  },
};

/** リストが0個のときに代わりに出す、「見え方がぴったり」の1項目。 */
const GOOD_MATCH: Item = {
  title: "良いところがそのまま伝わっている",
  body: "自分で思っている良いところが、{v}にもそのまま届いています。飾らなくても、ちゃんと伝わっている。それだけ、ふだんから自分らしくいられている証拠です。",
};
const MISREAD_MATCH: Item = {
  title: "誤解なし。ぴったり伝わっている",
  body: "{v}の目に映るあなたは、あなたが思うあなたとほとんど同じです。見せ方と受け取り方が、ぴったりそろっている。これ、なかなかないことです。ありのままのあなたで、大丈夫です。",
};

/** 良い向き =友達のほうが強く見ていた (神経症傾向だけは、友達のほうが低く見ていた)。 */
function isGoodDirection(key: BigFiveDimension, diff: number): boolean {
  return key === "N" ? diff < 0 : diff > 0;
}

function pickItems(self: BigFiveScores, friend: BigFiveScores, viewer: string) {
  const gaps = buildDimensionGaps(self, friend)
    .map((g) => ({ key: g.key, diff: g.otherPercent - g.selfPercent }))
    .filter((g) => g.diff !== 0)
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
  const goodGaps = gaps.filter((g) => isGoodDirection(g.key, g.diff));
  const misreadGaps = gaps.filter((g) => !isGoodDirection(g.key, g.diff));

  let good = goodGaps.filter((g) => Math.abs(g.diff) >= GAP).slice(0, MAX_GOOD);
  if (good.length < MAX_GOOD) {
    good = goodGaps.filter((g) => Math.abs(g.diff) >= SOFT_GAP).slice(0, MAX_GOOD);
  }
  if (good.length === 0) good = goodGaps.slice(0, 1);
  let misread = misreadGaps.filter((g) => Math.abs(g.diff) >= GAP).slice(0, MAX_MISREAD);
  if (misread.length < MAX_MISREAD) {
    misread = misreadGaps.filter((g) => Math.abs(g.diff) >= SOFT_GAP).slice(0, MAX_MISREAD);
  }

  const fill = (it: Item): Item => ({ title: it.title, body: it.body.replace(/\{v\}/g, viewer) });
  return {
    good: good.map((g) => fill(GOOD[g.key])),
    misread: misread.map((g) => fill(MISREAD[g.key])),
  };
}

function SubHeading({ children }: { children: string }) {
  return <h3 className="mb-3 text-[20px] font-bold text-[#2E2E5C]">{children}</h3>;
}

export function HiddenGoodPoints({
  selfScores,
  friendScores,
  viewer,
  sceneSrc,
}: {
  selfScores: BigFiveScores;
  friendScores: BigFiveScores;
  /** 「誰から見たか」の表示名 (例 "ゆいさん")。 */
  viewer: string;
  /** 挿絵の URL (sceneImageFor(自分のタイプ, "hidden"))。無ければ出さない。 */
  sceneSrc?: string | null;
}) {
  const { good, misread } = pickItems(selfScores, friendScores, viewer);
  // 2026-12-07 本人の指示: 0個のリストは消さずに、「見え方がぴったり」の1項目を緑の丸チェックで出す。
  //   誤解されやすいところが0個は約35%、良いところが0個は約1% (本番の1人目の友達のペア 2,970組で数えた)。
  const fill = (s: string) => s.replace(/\{v\}/g, viewer);
  const goodItems = good.length > 0 ? good : [{ title: GOOD_MATCH.title, body: fill(GOOD_MATCH.body) }];
  const misreadEmpty = misread.length === 0;
  return (
    <section className="mb-14">
      <div className="mb-4 flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border-[3px] border-[#2E2E5C] text-lg font-black text-[#2E2E5C]"
        >
          5
        </span>
        {/* 2026-12-07 本人の指示で、スマホでも1行に収める (12文字なので、他の章の30pxより小さく、画面幅に合わせる)。 */}
        <h2 className="text-[clamp(19px,6vw,30px)] font-black leading-tight text-[#2E2E5C] md:text-[36px]">
          自分では気づかないあなた
        </h2>
      </div>
      <p className="body-gothic mb-6 text-[15px] font-normal leading-[1.6] text-[#1A1A1A]">
        あなたの自己診断と、{viewer}の答え。ちがっていたところを集めました。
      </p>
      {/* 2026-12-07 本人の指示で挿絵を入れた。自分のタイプのグループの絵
          (public/characters/scenes/<group>_hidden.webp: 背中の札を、友達が手鏡で見せてくれる場面)。
          大きさは ③ 恋愛傾向の挿絵と同じ。 */}
      {sceneSrc && (
        <SmoothImage
          src={sceneSrc}
          alt=""
          width={1536}
          height={768}
          sizes="(min-width: 824px) 760px, (min-width: 768px) calc(100vw - 64px), (min-width: 592px) 560px, calc(100vw - 32px)"
          className="mx-auto mb-8 h-auto w-full max-w-[560px] md:max-w-[760px]"
        />
      )}
      <div className="mb-10">
        <SubHeading>良いところ</SubHeading>
        <CheckList items={goodItems} />
      </div>
      <div>
        <SubHeading>誤解されやすいところ</SubHeading>
        {misreadEmpty ? (
          <CheckList items={[{ title: MISREAD_MATCH.title, body: fill(MISREAD_MATCH.body) }]} />
        ) : (
          <WarnList items={misread} />
        )}
      </div>
    </section>
  );
}
