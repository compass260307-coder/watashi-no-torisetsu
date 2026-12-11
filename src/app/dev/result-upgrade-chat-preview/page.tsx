import { notFound } from "next/navigation";
import { ResultUpgradeChat } from "@/components/result-upgrade/ResultUpgradeChat";
import { ResultUpgradeChatLauncher } from "@/components/result-upgrade/ResultUpgradeChatLauncher";

// ローカル専用: 日本語Webの結果アップグレードの会話を確かめる。
//   ?reveal=treasure     7問を答え終えたあとを、以前の宝箱で見る (既定は本番の特典ルーレット)
//   ?answered=1       7問を答え終えた状態 (見本の答え) から始める
//   ?screen=current   値札の画面の A/B を current 群で見る (既定は refined。lib/result-upgrade-screen-test.ts)
const SAMPLE_ANSWERS = [
  "ねこ。気まぐれだけど甘えたいときもあるから",
  "おばあちゃんのカレー",
  "スケッチブック。何もなくても絵を描いていられる",
  "家族を旅行に連れていく",
  "最終日にまとめてやるタイプ",
  "ゴールデンレトリバー。いつもそばで笑っていてくれそう",
  "時間を止める力。寝坊しなくなる",
];

export default async function ResultUpgradeChatPreviewPage({
  searchParams,
}: {
  searchParams?: Promise<{ reveal?: string | string[]; answered?: string | string[]; screen?: string | string[] }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = searchParams ? await searchParams : {};
  const revealStyle = params.reveal === "treasure" ? "treasure" : "roulette";
  const existingAnswers = params.answered === "1" ? SAMPLE_ANSWERS : [];
  const screen = params.screen === "current" ? "current" : "refined";
  const link = (reveal: string, answered: boolean, nextScreen: string = screen) =>
    `?reveal=${reveal}${answered ? "&answered=1" : ""}${nextScreen === "current" ? "&screen=current" : ""}`;
  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,#FFF8E8_0,#F5F4FB_42%,#F5F4FB_100%)] px-4 py-10 md:px-8">
      <div className="mx-auto mb-7 max-w-[720px] text-center">
        <p className="text-[12px] font-black tracking-[0.14em] text-[#9A6A24]">LOCAL PREVIEW</p>
        <h1 className="mt-2 text-[30px] font-black text-[#2E2E5C]">Aliceの7つの質問（日本語Web）</h1>
        <p className="mt-3 text-[14px] text-[#66657B]">プレビューでは回答の保存と決済は行いません。Aliceの反応は実際にAIで作ります。</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2 text-[13px] font-bold">
          {[
            ["roulette", false, "特典ルーレット・1問目から"],
            ["roulette", true, "特典ルーレット・答え終えたところから"],
            ["treasure", false, "以前の宝箱・1問目から"],
            ["treasure", true, "以前の宝箱・答え終えたところから"],
          ].map(([reveal, answered, label]) => (
            <a
              key={String(label)}
              href={link(String(reveal), Boolean(answered))}
              className={`rounded-full border px-3 py-1.5 ${
                revealStyle === reveal && (existingAnswers.length > 0) === answered
                  ? "border-[#2E2E5C] bg-[#2E2E5C] text-white"
                  : "border-[#2E2E5C]/20 bg-white text-[#2E2E5C]"
              }`}
            >
              {String(label)}
            </a>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap justify-center gap-2 text-[13px] font-bold">
          {[
            ["current", "値札の画面: 今の本番（current）"],
            ["refined", "値札の画面: 新しい画面（refined）"],
          ].map(([value, label]) => (
            <a
              key={value}
              href={link(revealStyle, existingAnswers.length > 0, value)}
              className={`rounded-full border px-3 py-1.5 ${
                screen === value ? "border-[#9A6A24] bg-[#9A6A24] text-white" : "border-[#9A6A24]/30 bg-white text-[#9A6A24]"
              }`}
            >
              {label}
            </a>
          ))}
        </div>
        <ResultUpgradeChatLauncher
          locale="ja"
          ownerToken="preview"
          premiumPaid={false}
          preview
          existingAnswers={existingAnswers}
          revealStyle={revealStyle}
          className="mt-5 inline-flex min-h-12 items-center justify-center rounded-full bg-[#2E2E5C] px-7 py-3 text-sm font-bold text-white"
        >
          フル画面のチャットで開く（結果ページと同じ表示）
        </ResultUpgradeChatLauncher>
      </div>
      <ResultUpgradeChat
        key={`${revealStyle}-${existingAnswers.length}-${screen}`}
        locale="ja"
        ownerToken="preview"
        premiumPaid={false}
        preview
        existingAnswers={existingAnswers}
        revealStyle={revealStyle}
        screenOverride={screen}
      />
    </main>
  );
}
