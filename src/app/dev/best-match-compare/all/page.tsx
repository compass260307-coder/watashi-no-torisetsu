import { notFound } from "next/navigation";

// ローカル専用: 相性の一番良い相手との 2 人の絵 28 枚を、もとのキャラの絵と並べて点検する (2026-12-10)。
const ROWS: string[][] = [["sparkle-dolphin__N", "寄添者", "クラゲ", "/characters/v3/jellyfish_N.webp", "賢者", "ワシ", "/characters/v3/eagle_R.webp"], ["sparkle-dolphin__R", "先導者", "イルカ", "/characters/v3/dolphin_R.webp", "賢者", "ワシ", "/characters/v3/eagle_R.webp"], ["ambition-lion__N", "采配者", "メカジキ", "/characters/v3/swordfish_N.webp", "賢者", "ワシ", "/characters/v3/eagle_R.webp"], ["ambition-lion__R", "将軍", "シャチ", "/characters/v3/orca_R.webp", "賢者", "ワシ", "/characters/v3/eagle_R.webp"], ["quiet-owl__N", "詩人", "インコ", "/characters/v3/parakeet_N.webp", "先導者", "イルカ", "/characters/v3/dolphin_R.webp"], ["seeker-wolf__N", "理論家", "ツバメ", "/characters/v3/swallow_N.webp", "先導者", "イルカ", "/characters/v3/dolphin_R.webp"], ["seeker-wolf__R", "ストラテジスト", "タカ", "/characters/v3/hawk_R.webp", "先導者", "イルカ", "/characters/v3/dolphin_R.webp"], ["idea-monkey__N", "ジャーナリスト", "クマノミ", "/characters/v3/clownfish_N.webp", "表現者", "ハクチョウ", "/characters/v3/swan_R.webp"], ["idea-monkey__R", "フェススター", "アザラシ", "/characters/v3/seal_R.webp", "表現者", "ハクチョウ", "/characters/v3/swan_R.webp"], ["whim-fox__N", "弁才家", "タコ", "/characters/v3/octopus_N.webp", "表現者", "ハクチョウ", "/characters/v3/swan_R.webp"], ["whim-fox__R", "革命家", "サメ", "/characters/v3/shark_R.webp", "表現者", "ハクチョウ", "/characters/v3/swan_R.webp"], ["dreamer-rabbit__N", "空想家", "ペンギン", "/characters/v3/penguin_N.webp", "フェススター", "アザラシ", "/characters/v3/seal_R.webp"], ["fantasy-cat__N", "収集家", "カラス", "/characters/v3/crow_N.webp", "フェススター", "アザラシ", "/characters/v3/seal_R.webp"], ["fantasy-cat__R", "職人", "ペリカン", "/characters/v3/pelican_R.webp", "フェススター", "アザラシ", "/characters/v3/seal_R.webp"], ["caretaker-dog__N", "アテンダント", "ウサギ", "/characters/v3/rabbit_N.webp", "守護者", "ドラゴン", "/characters/v3/dragon_R.webp"], ["caretaker-dog__R", "幹事", "イヌ", "/characters/v3/dog_R.webp", "守護者", "ドラゴン", "/characters/v3/dragon_R.webp"], ["brisk-tiger__N", "師範", "ゾウ", "/characters/v3/elephant_N.webp", "守護者", "ドラゴン", "/characters/v3/dragon_R.webp"], ["brisk-tiger__R", "実務家", "クマ", "/characters/v3/bear_R.webp", "守護者", "ドラゴン", "/characters/v3/dragon_R.webp"], ["earnest-elephant__N", "夢想家", "ユニコーン", "/characters/v3/unicorn_N.webp", "幹事", "イヌ", "/characters/v3/dog_R.webp"], ["steady-turtle__N", "飛翔家", "ペガサス", "/characters/v3/pegasus_N.webp", "幹事", "イヌ", "/characters/v3/dog_R.webp"], ["steady-turtle__R", "不屈者", "フェニックス", "/characters/v3/phoenix_R.webp", "幹事", "イヌ", "/characters/v3/dog_R.webp"], ["smiley-panda__N", "演出家", "キツネ", "/characters/v3/fox_N.webp", "数寄者", "ゴーレム", "/characters/v3/golem_R.webp"], ["smiley-panda__R", "楽天家", "リス", "/characters/v3/squirrel_R.webp", "数寄者", "ゴーレム", "/characters/v3/golem_R.webp"], ["playful-raccoon__N", "開拓者", "チーター", "/characters/v3/cheetah_N.webp", "数寄者", "ゴーレム", "/characters/v3/golem_R.webp"], ["playful-raccoon__R", "勝負師", "トラ", "/characters/v3/tiger_R.webp", "数寄者", "ゴーレム", "/characters/v3/golem_R.webp"], ["gentle-koala__N", "審美者", "エンジェル", "/characters/v3/angel_N.webp", "楽天家", "リス", "/characters/v3/squirrel_R.webp"], ["solo-hedgehog__N", "探偵", "オバケ", "/characters/v3/ghost_N.webp", "楽天家", "リス", "/characters/v3/squirrel_R.webp"], ["solo-hedgehog__R", "風雲児", "ガイコツ", "/characters/v3/skeleton_R.webp", "楽天家", "リス", "/characters/v3/squirrel_R.webp"]];

export default function BestMatchAllPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="grid grid-cols-4 gap-3 bg-white p-3 text-[#14161b]">
      {ROWS.map(([type, name, animal, img, pname, panimal, pimg]) => (
        <div key={type} className="rounded-lg border border-[#e6e5e1] p-2">
          <p className="text-[12px] font-bold">{name}({animal}) × {pname}({panimal})</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/result-upgrade/best-match/${type}.webp`} alt="" className="w-full bg-[#DAD3F5]" />
          <div className="mt-1 flex gap-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img} alt="" className="w-1/2" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={pimg} alt="" className="w-1/2" />
          </div>
        </div>
      ))}
    </main>
  );
}
