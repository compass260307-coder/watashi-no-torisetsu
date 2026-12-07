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

/** 友達のほうが強く見ていた向きで出す、良いところ。 */
const GOOD: Record<BigFiveDimension, Item> = {
  O: {
    title: "隠れきれてない好奇心",
    body: "新しいお店や話題を見つけてくるあなたを、{v}はいつも楽しみにしています。あなたが「これ面白いよ」と話すと、{v}も試してみたくなります。自分では普通だと思っている好奇心が、まわりの毎日を少しずつ楽しくしています。",
  },
  C: {
    title: "思った以上のしっかり者",
    body: "約束の時間や頼まれごとを、あなたはきちんと守ります。自分では当たり前のことでも、{v}はそこにいつも助けられています。「この人に任せれば大丈夫」と、{v}は安心してあなたを頼っています。",
  },
  E: {
    title: "無自覚ムードメーカー",
    body: "あなたが来ると、その場が少し明るくなります。{v}は、あなたのひと言や笑い声に何度も元気をもらっています。自分では控えめなつもりでも、まわりを明るくする力はちゃんと届いています。",
  },
  A: {
    title: "気づかれてるやさしさ",
    body: "あなたは、誰かが困っているとさりげなく手を貸せる人です。そんな小さな気づかいを、{v}はちゃんと見ています。あなたが忘れてしまうくらい自然にやっていることが、{v}にはうれしい思い出として残っています。",
  },
  N: {
    title: "頼れる落ち着き",
    body: "まわりが慌てている場面でも、あなたは落ち着いていられます。{v}は、そんなあなたがそばにいるだけで安心できます。自分では普通にしているつもりでも、その落ち着きが{v}の支えになっています。",
  },
};

/** 良いところの逆の向きで出す、誤解されやすいところ。 */
const MISREAD: Record<BigFiveDimension, Item> = {
  O: {
    title: "慎重派に見られがち",
    body: "{v}から見ると、あなたは新しいものより、慣れたものを選ぶ人に映っています。本当は気になっていても、口に出さずにいることが多いのかもしれません。「これ気になってる」とひと言話すだけで、{v}はあなたの好奇心にもっと気づけます。",
  },
  C: {
    title: "マイペースに見られがち",
    body: "{v}から見ると、あなたは自分で思うより、のんびりした人に映っています。連絡や予定を、あとでまとめて片づけようとしていませんか。返事を少し早めるだけで、あなたのきちんとしたところが{v}にも伝わります。",
  },
  E: {
    title: "おとなしく見られがち",
    body: "{v}から見ると、あなたは自分で思うより、静かな人に映っています。楽しんでいても、それが顔や声に出にくいのかもしれません。「楽しいね」と言葉にするだけで、{v}はもっと気軽にあなたを誘えます。",
  },
  A: {
    title: "クールに見られがち",
    body: "{v}から見ると、あなたは自分で思うより、さっぱりした人に映っています。やさしい気持ちがあっても、言葉が短いと伝わりにくいことがあります。「ありがとう」をひと言足すだけで、あなたのやさしさが{v}にちゃんと届きます。",
  },
  N: {
    title: "心配性に見られがち",
    body: "{v}から見ると、あなたは自分で思うより、気にしやすい人に映っています。小さな不安が、表情や言葉に出ているのかもしれません。それは物事をていねいに考えているからこそなので、不安なときは{v}に話してみてください。",
  },
};

/** リストが0個のときに代わりに出す、「見え方がぴったり」の1項目。 */
const GOOD_MATCH: Item = {
  title: "良いところがそのまま伝わっている",
  body: "あなたが自分で思っている良いところは、{v}にもそのまま伝わっています。大きなずれがないのは、ふだんから自分らしくいられている証拠です。飾らないあなたを、{v}はちゃんと見ています。",
};
const MISREAD_MATCH: Item = {
  title: "誤解なし。ぴったり伝わっている",
  body: "{v}の目に映るあなたは、あなたが思っているあなたとほとんど同じです。自分の見せ方と、相手の受け取り方がそろっているのは、なかなかないことです。{v}には、ありのままのあなたがちゃんと届いています。",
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
        自分の診断と、{viewer}の見え方がずれていたところです。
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
