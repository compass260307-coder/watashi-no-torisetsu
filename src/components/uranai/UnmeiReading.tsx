// 運命の設計図 (/unmei) の鑑定表示。生JSONを購入者向けに整形する presentational コンポーネント。
//
// 2026-08-05: ページ全体を「夜空の旅」形式に刷新 (出生図ステージの方向性を全体へ拡張)。
//   - 地色は紺 (#17172E)。StarBackdrop (fixed) が全篇の星空を敷き、スクロールで
//     コンテンツだけが流れる = それ自体が奥行きのパララックスになる。
//   - 構成: 表紙 (タイトル+hitokoto を1画面中央) → 出生図ステージ (スクロール演出)
//     → 4章 (Reveal で段落が浮かび上がる) → 結びの一言。
//   - 文字は白。アクセントは金 (#F5D66B) のみ (紺・黄・白の3色を維持)。
//   - 章見出し = 金の丸数字バッジ + h2 白。本文 = body-gothic 白/85・ゆったり行間
//     (暗地の長文は白地より行間を広く取る)。
//
// 入力JSONの正 (src/lib/unmei/prompts.mjs のスキーマ):
//   { hitokoto: string, sections: [{ id, title, body }] } (sections は haichi/kokoro/chosen/grace の4本)
// ※ subline に相当するフィールドはデータに存在しないため表示しない (縦位置だけ将来用に確保)。

import NatalChartStage from "@/components/uranai/NatalChartStage";
import UnmeiUpgradeInvite, { type UnmeiUpgradeOffer } from "@/components/uranai/UnmeiUpgradeInvite";
import Image from "next/image";
import { Reveal } from "@/components/uranai/Reveal";
import { StarBackdrop } from "@/components/uranai/StarBackdrop";
import { TypeConstellation } from "@/components/uranai/TypeConstellation";
import UnmeiChartDetails from "@/components/uranai/UnmeiChartDetails";
import UnmeiViewTracker from "@/components/uranai/UnmeiViewTracker";
import type { Chart, MoonArc } from "@/lib/unmei/chart-view";
import type { UnmeiIdentity } from "@/lib/unmei/prompt-inputs";
import type { AppResultLocale } from "@/i18n/result";
import { UNMEI_READING_COPY } from "@/i18n/unmei";
import { tidyAliceReply } from "@/lib/hoshiyomi/display-text";

type UnmeiSection = { id?: string; title?: string; subline?: string; body?: string };
type UnmeiReadingData = { hitokoto?: string; sections?: UnmeiSection[] };

export default function UnmeiReading({
  reading,
  chart = null,
  timeUnknown = false,
  moonArc = null,
  essence = null,
  characterSlug = null,
  identity = null,
  trackView = true,
  locale = "ja",
  upgradeOffer,
}: {
  reading: unknown;
  chart?: Chart | null;
  timeUnknown?: boolean;
  moonArc?: MoonArc | null;
  essence?: string | null;
  characterSlug?: string | null; // 表紙のキャラクター星座アート選択 (例: "dolphin")
  identity?: UnmeiIdentity | null; // 表紙カードの称号・キャッチ・グループ
  trackView?: boolean;
  locale?: AppResultLocale;
  upgradeOffer?: UnmeiUpgradeOffer;
}) {
  const copy = UNMEI_READING_COPY[locale];
  const typeTitle = essence ?? identity?.typeName;
  const data = (reading ?? {}) as UnmeiReadingData;
  // 保存ずみの鑑定文にも効くよう、表示の直前で「**」と日本語の表記（「...」「分かる」）をそろえる。
  const hitokoto = typeof data.hitokoto === "string" ? tidyAliceReply(data.hitokoto.trim(), locale) : "";
  const sections: UnmeiSection[] = Array.isArray(data.sections)
    ? data.sections
        .filter((s): s is UnmeiSection => !!s && typeof s === "object")
        .map((s) => (typeof s.body === "string" ? { ...s, body: tidyAliceReply(s.body, locale) } : s))
    : [];

  return (
    <main className="relative bg-[#17172E] pb-32 text-white">
      {trackView ? (
        <UnmeiViewTracker eventName="unmei_reading_view" state="ready" />
      ) : null}

      {/* 全篇の星空 (fixed)。後続のコンテンツは relative で星の上に描く */}
      <StarBackdrop />

      <div className="relative">
        {(locale === "ja" || locale === "ko") && (
          <section aria-label={locale === "ko" ? "Alice의 안내" : "Aliceからの案内"} className="relative mx-auto h-[min(820px,calc(100svh-100px))] min-h-[600px] max-w-[640px] overflow-hidden bg-[#09182A]">
            <Image src="/mascot/unmei-alice-complete-room-v1.webp" alt={locale === "ko" ? "완성된 별의 노트를 보여 주는 Alice" : "完成した星のノートを見せてくれるAlice"} fill priority sizes="(min-width: 640px) 640px, 100vw" className="object-cover object-[center_52%]" />
            <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,#07122488,transparent_30%,transparent_70%,#17172E)]" />
            <div className="absolute inset-x-4 top-[5%] text-center text-[#FFF7E6]">
              <p className="mb-3 text-xs font-bold tracking-widest text-[#EACC8D]">Alice</p>
              <p className="text-[21px] font-bold leading-[1.8] md:text-[27px]">{locale === "ko" ? <>완성됐어요.<br />당신의 설계도를 함께 살펴봐요.</> : <>できたよ。<br />あなたの設計図を一緒に見ていこう。</>}</p>
            </div>
            <a href="#unmei-chart" className="absolute inset-x-0 bottom-[5%] mx-auto flex w-fit flex-col items-center gap-2 rounded-full px-6 py-3 text-sm font-bold text-[#FFF7E6] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5D66B]">
              {locale === "ko" ? "나의 별 보기" : "あなたの星を見る"}
              <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="m6 9 6 6 6-6" /></svg>
            </a>
          </section>
        )}
        <div id="unmei-chart" className="scroll-mt-16">
        {/* ===== 開幕: 出生図ステージ (2026-08-06 指示でページ先頭へ)。
            寝ていた出生図が起き上がる旅からページが始まる。chart 無しなら非表示 ===== */}
        <NatalChartStage
          chart={chart}
          timeUnknown={timeUnknown}
          moonArc={moonArc}
          essence={essence}
          locale={locale}
        />
        </div>

        {/* ===== 章への橋渡し: 星のアイデンティティカード (2026-08-06 全面刷新) =====
            出生図 (=事実) から鑑定本文 (=物語) へ渡す踊り場。ここで「あなたは誰か」を
            はっきり告げる: キャラクターの星座を額装したカードに、称号 (金の主役) と
            タイプ名・グループ、そして一行キャッチ (明確なメッセージ) を重ねる。
            hitokoto (鑑定本文の導入) はカード下に静かに置く。 */}
        <section className="relative flex min-h-[92svh] flex-col items-center justify-center px-6 py-16 text-center">
          <Reveal>
            <h1 className="text-[12px] font-black tracking-[0.34em] text-[#F5D66B]">
              {copy.title}
            </h1>
          </Reveal>

          <Reveal delay={200}>
            {/* 星のアイデンティティカード: 金の細枠 + 四隅の✦ + ガラス地 */}
            <div className="relative mt-7 w-[320px] max-w-full rounded-[26px] border border-[#F5D66B]/25 bg-white/[0.05] px-6 pb-8 pt-7 shadow-[0_10px_50px_rgba(0,0,0,0.35)] md:w-[380px]">
              {/* 四隅の小さな✦ (額装のあしらい) */}
              {[
                "left-3 top-3",
                "right-3 top-3",
                "left-3 bottom-3",
                "right-3 bottom-3",
              ].map((pos) => (
                <span
                  key={pos}
                  aria-hidden="true"
                  className={`absolute ${pos} text-[10px] leading-none text-[#F5D66B]/50`}
                >
                  ✦
                </span>
              ))}

              {/* キャラクターの星座 (額の中の主役の絵) */}
              <TypeConstellation essence={essence} characterSlug={characterSlug} />

              {/* ✦ 区切り線 */}
              <div className="mx-auto mt-2 flex items-center justify-center gap-2.5">
                <span className="h-px w-10 bg-gradient-to-r from-transparent to-[#F5D66B]/50" />
                <span aria-hidden="true" className="text-[10px] text-[#F5D66B]">
                  ✦
                </span>
                <span className="h-px w-10 bg-gradient-to-l from-transparent to-[#F5D66B]/50" />
              </div>

              {/* 称号 = 金の主役 (＝この鑑定が告げる「あなた」) */}
              {typeTitle ? (
                <>
                  <p className="mt-4 text-[12px] font-bold tracking-[0.2em] text-white/55">
                    {copy.youAre}
                  </p>
                  <h2 className="mt-1.5 bg-gradient-to-b from-[#F9EBB0] via-[#EDD174] to-[#C9A63E] bg-clip-text text-[34px] font-black tracking-[0.14em] text-transparent md:text-[40px]">
                    {typeTitle}
                  </h2>
                  {identity && (
                    <p className="mt-2 flex items-center justify-center gap-2 text-[12.5px] font-bold text-white/70">
                      <span
                        aria-hidden="true"
                        className="inline-block h-1.5 w-1.5 rounded-full"
                        style={{ background: identity.groupColor }}
                      />
                      <span>
                        {identity.groupLabel}{copy.groupSuffix}
                      </span>
                    </p>
                  )}
                </>
              ) : (
                <h2 className="mt-4 text-[22px] font-black tracking-[0.14em] text-[#F5D66B]">
                  {copy.fallbackConstellation}
                </h2>
              )}
            </div>
          </Reveal>

          {/* 一行キャッチ = 明確なメッセージ (32タイプ固有のモットー) */}
          {identity?.catchphrase && (
            <Reveal delay={380}>
              <p className="mx-auto mt-9 max-w-[540px] text-[19px] font-black leading-[1.9] text-white md:text-[22px]">
                {locale === "ja"
                  ? `「${identity.catchphrase}」`
                  : `“${identity.catchphrase}”`}
              </p>
            </Reveal>
          )}

          {/* hitokoto = 鑑定本文の詩的な導入 (カードより控えめに) */}
          {hitokoto && (
            <Reveal delay={520}>
              <p className="mx-auto mt-6 max-w-[540px] text-[15px] font-bold leading-[2] text-white/70 md:text-[16px]">
                {hitokoto}
              </p>
            </Reveal>
          )}
        </section>

        {/* ===== 出生図データ: 天体図(=全体像)→表(=詳細)→鑑定文(=物語) の橋渡し。 ===== */}
        <UnmeiChartDetails chart={chart} locale={locale} />

        {/* ===== 4章: スクロールに合わせて段落が浮かび上がる ===== */}
        {sections.map((sec, i) => {
          const paragraphs = (sec.body ?? "")
            .split("\n\n")
            .map((p) => p.trim())
            .filter(Boolean);
          return (
            <section
              key={sec.id ?? i}
              aria-label={sec.title ?? undefined}
              className="mt-24 md:mt-32"
            >
              <div className="mx-auto max-w-[640px] px-6">
                <Reveal>
                  {/* 章見出し: 金の丸数字 + 白タイトル (夜空の中の道しるべ) */}
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border-[3px] border-[#F5D66B] text-lg font-black text-[#F5D66B]"
                    >
                      {i + 1}
                    </span>
                    <h2 className="text-[26px] font-black leading-tight text-white md:text-[32px]">
                      {copy.sectionTitles[
                        sec.id as keyof typeof copy.sectionTitles
                      ] ?? sec.title}
                    </h2>
                  </div>

                  {/* subline: 見出し直下の1行 (スコア%×星の要素)。旧 reading では未提供のため非表示。 */}
                  {typeof sec.subline === "string" && sec.subline.trim() && (
                    <p className="mt-3 text-sm text-white/60">
                      {sec.subline.trim()}
                    </p>
                  )}
                </Reveal>

                {/* 章の挿絵スロット: 画像は別途制作。差し込めるよう見出しと本文の間に余白を確保する。 */}
                <div className="mt-7">
                  {paragraphs.map((para, pi) => (
                    <Reveal key={pi}>
                      <p className="body-gothic mb-5 text-[16px] font-normal leading-[1.9] text-white/85 last:mb-0 md:text-[17px]">
                        {para}
                      </p>
                    </Reveal>
                  ))}
                </div>
              </div>
            </section>
          );
        })}

        {/* ===== 結び: Aliceから次の案内 ===== */}
        {locale === "ja" || locale === "ko" ? <div className="px-4 md:px-6"><UnmeiUpgradeInvite offer={upgradeOffer} locale={locale} /></div> : <section className="mt-28 px-6 text-center md:mt-36">
          <Reveal>
            <span aria-hidden="true" className="text-[20px] text-[#F5D66B]">
              ✦
            </span>
            <p className="mx-auto mt-6 max-w-[560px] text-[18px] font-bold leading-[2] md:text-[20px]">
              {copy.ending[0]}
              <br />
              {copy.ending[1]}
            </p>
          </Reveal>
        </section>}
      </div>
    </main>
  );
}
