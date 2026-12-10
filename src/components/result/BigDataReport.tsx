import Image from "next/image";
import type { ReactNode } from "react";
import type { BigDataReportData } from "@/lib/bigdata-report";
import { phraseWrapJa } from "@/lib/ja-phrase";
import { BestMatchFlipCard } from "./BestMatchFlipCard";

const card = "rounded-2xl border border-[#2E2E5C]/10 p-4 shadow-[0_2px_10px_rgba(42,58,92,0.08)]";
const whiteCard = `${card} bg-white`;
const metric = "text-[36px] font-black leading-tight text-[#EC6F9B] md:text-[42px]";
const caption = "text-[13px] leading-snug text-[#66657B]";
const pink = "#EC6F9B";
const lavender = "#BDB4EA";

const ZWSP = "\u200B";

/** 文節で折り返す。1文字だけの切れ端（「人」「な」など）は隣とつなげ、1文字だけが次の行に落ちないようにする。 */
function wrapJa(text: string) {
  const parts = phraseWrapJa(text, { clauseKeepMax: 6 }).split(ZWSP);
  const merged: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (part.length <= 1 && i < parts.length - 1) {
      parts[i + 1] = part + parts[i + 1];
    } else if (part.length <= 1 && merged.length > 0) {
      merged[merged.length - 1] += part;
    } else {
      merged.push(part);
    }
  }
  return merged.join(ZWSP);
}

function Phrase({ children }: { children: string }) {
  return <span className="phrase-jp">{wrapJa(children)}</span>;
}

function Body({ children }: { children: string }) {
  return <p className="body-gothic text-[17px] leading-[1.4] text-[#1A1A1A]"><Phrase>{children}</Phrase></p>;
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h4 className="mb-2.5 text-[18px] font-black text-[#2E2E5C] md:text-[20px]"><Phrase>{title}</Phrase></h4>
      {children}
    </section>
  );
}

function DotGrid({ count, seed, label }: { count: number; seed: string; label: string }) {
  // 内側の点だけを、タイプ名を種にして重複なく選ぶ（同じ結果なら毎回同じ並び）。
  const interior = Array.from({ length: 38 * 23 }, (_, i) => (1 + Math.floor(i / 38)) * 40 + 1 + i % 38);
  let state = [...seed].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0, 7);
  const highlighted = new Set<number>();
  for (let i = 0; i < Math.min(count, interior.length); i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = i + Math.floor(state / 2 ** 32 * (interior.length - i));
    [interior[i], interior[j]] = [interior[j], interior[i]];
    highlighted.add(interior[i]);
  }
  return (
    <svg viewBox="0 0 400 250" role="img" aria-label={label} className="my-3 block w-full">
      {Array.from({ length: 1000 }, (_, i) => {
        const active = highlighted.has(i);
        return <circle key={i} cx={5 + (i % 40) * 10} cy={5 + Math.floor(i / 40) * 10}
          r={active ? 4.4 : 3.1} fill={active ? pink : lavender} />;
      })}
    </svg>
  );
}

type Bars = { share: number; isYou: boolean; inTop?: boolean }[];

// 棒の幅だけを伸縮し、端の棒でも目印と文字をカードの内側に収める。
function BarsChart({ bars, description, image }: { bars: Bars; description: string; image?: string }) {
  const max = Math.max(...bars.map(({ share }) => share));
  const index = bars.findIndex(({ isYou }) => isYou);
  const x = `${(index + 0.5) / bars.length * 100}%`;
  const height = (share: number) => Math.max(1, share / max * 72);
  const markerBottom = height(bars[index].share) + 5;
  const markerHalf = image ? 17 : 22;
  return (
    <div role="img" aria-label={description} className="relative mt-3" style={{ height: image ? 119 : 108 }}>
      <svg aria-hidden="true" viewBox={`0 0 ${bars.length * 10} 72`} preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 h-[72px] w-full border-b border-[#2E2E5C]/15">
        {bars.map(({ share, isYou, inTop }, i) => (
          <rect key={i} x={i * 10 + 1} y={72 - height(share)} width={8} height={height(share)}
            rx={1.3} fill={isYou ? pink : inTop ? "#8F84D6" : lavender} />
        ))}
      </svg>
      <span className="absolute -translate-x-1/2" style={{
        left: `clamp(${markerHalf}px, ${x}, calc(100% - ${markerHalf}px))`, bottom: markerBottom + 5,
      }}>
        {image ? (
          <Image src={image} alt="" width={34} height={34}
            className="size-[34px] rounded-full border border-[#EC6F9B] bg-[#FFF8EC] object-contain" />
        ) : (
          <span className="block whitespace-nowrap rounded-full bg-[#2E2E5C] px-1.5 py-0.5 text-[12px] font-bold leading-none text-white">あなた</span>
        )}
      </span>
      <span aria-hidden="true" className="absolute -translate-x-1/2 border-x-[4px] border-t-[5px] border-x-transparent border-t-[#EC6F9B]"
        style={{ left: x, bottom: markerBottom - 1 }} />
    </div>
  );
}

/** 32 タイプの割合を多い順に並べた棒。あなたの棒だけピンクで、上に「あなた」の札。点線は 32 タイプが同じ人数のときの高さ。 */
function RarityBars({ bars, description }: { bars: Bars; description: string }) {
  const max = Math.max(...bars.map(({ share }) => share));
  const index = bars.findIndex(({ isYou }) => isYou);
  const H = 96;
  const h = (share: number) => Math.max(3, (share / max) * H);
  const x = `${((index + 0.5) / bars.length) * 100}%`;
  return (
    <div role="img" aria-label={description} className="relative mt-2 h-[132px]">
      <div aria-hidden className="absolute inset-x-0 bottom-0 flex h-[96px] items-end gap-[3px] border-b-2 border-[#2E2E5C]/10">
        {bars.map(({ share, isYou }, i) => (
          <span key={i} className="flex-1 rounded-t-[4px]"
            style={{ height: h(share), background: isYou ? `linear-gradient(180deg, ${pink}, #F49BBB)` : "#DCD6F5" }} />
        ))}
      </div>
      <span aria-hidden className="absolute -translate-x-1/2 whitespace-nowrap rounded-full bg-[#EC6F9B] px-2 py-0.5 text-[12px] font-black leading-none text-white shadow-[0_2px_0_rgba(0,0,0,0.12)]"
        style={{ left: `clamp(24px, ${x}, calc(100% - 24px))`, bottom: h(bars[index].share) + 10 }}>あなた</span>
      <span aria-hidden className="absolute -translate-x-1/2 border-x-[5px] border-t-[6px] border-x-transparent border-t-[#EC6F9B]"
        style={{ left: x, bottom: h(bars[index].share) + 4 }} />
    </div>
  );
}

function PoleLabels({ left, right }: { left: string; right: string }) {
  return (
    <div className={`mt-1.5 grid grid-cols-2 gap-3 ${caption}`}>
      <span><Phrase>{left}</Phrase></span>
      <span className="text-right"><Phrase>{right}</Phrase></span>
    </div>
  );
}

function StrengthCard({ strength, rank }: { strength: BigDataReportData["strengths"][number]; rank: number }) {
  return (
    <div className={whiteCard}>
      <div className="flex items-start gap-2">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-[#E2A92B] text-[14px] font-black">{rank}</span>
        <h5 className="text-[18px] font-black leading-snug"><Phrase>{strength.label}</Phrase></h5>
      </div>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
        <strong className={metric}>{strength.top}</strong>
        {strength.oneIn && <span className={caption}>{strength.oneIn}</span>}
      </div>
      <BarsChart bars={strength.histogram} description={`${strength.label}の分布。あなたは${strength.top}`} />
      <PoleLabels left={strength.leftLabel} right={strength.rightLabel} />
      {/* 説明と「こんな場面で光る」は置かない。数字と図だけで見せる (2026-12-10 本人の指定)。 */}
    </div>
  );
}

/**
 * 買う前の鍵の後ろに敷く見本。買った後に出るカードと同じ形（強みの 2・3 位、めくる前の夜空のカード 3 枚）を、
 * どのタイプにも同じ中身で見せる。数字・タイプ名・キャラの影は出さない (2026-12-10 本人「背景が実際のコンテンツと異なっている」)。
 */
const DECOY_BARS: Bars = [2, 3, 5, 8, 12, 17, 22, 27, 31, 33, 32, 29, 25, 20, 15, 11, 7, 5, 3, 2].map((share, i) => ({ share, isYou: i === 17 }));
const DECOY_RARITY = [10, 7, 6, 5.6, 5.2, 4.8, 4.5, 4.3, 4.1, 3.9, 3.7, 3.5, 3.3, 3.1, 3, 2.9, 2.8, 2.7, 2.6, 2.5, 2.4, 2.3, 2.2, 2.1, 2, 1.9, 1.8, 1.6, 1.4, 1.2, 1, 0.8];

export function BigDataLockedPreview() {
  const night = (badge: string, shadow?: ReactNode) => (
    <BestMatchFlipCard badge={badge} shadow={shadow ?? <span />}>
      <span />
    </BestMatchFlipCard>
  );
  return (
    <div className="space-y-8">
      <Block title="あなたのめずらしい強み">
        <div className="grid gap-3 md:grid-cols-2">
          {[2, 3].map((rank) => (
            // スマホでは 3 位を省き、限られた高さで夜空のカードまで見えるようにする。
            <div key={rank} className={`${whiteCard} ${rank === 3 ? "hidden md:block" : ""}`}>
              <div className="flex items-start gap-2">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-[#E2A92B] text-[14px] font-black">{rank}</span>
                <span className="mt-1 h-3.5 w-40 rounded-full bg-[#2E2E5C]/20" />
              </div>
              <span className="mt-3 block h-8 w-32 rounded-lg bg-[#EC6F9B]/35" />
              <BarsChart bars={DECOY_BARS} description="" />
            </div>
          ))}
        </div>
      </Block>
      <div className="grid gap-8 md:grid-cols-2 md:gap-6">
        <Block title="あなたと相性の一番良い人は...">{night("相性 No.1")}</Block>
        <Block title="友達からは、どのタイプに見える？">{night("友達の診断 No.1")}</Block>
      </div>
      <Block title="あなたのタイプは、どれくらいめずらしい？">
        {night("めずらしさ ランキング",
          <div className="pointer-events-none absolute inset-x-[12%] bottom-[22%] flex h-[46%] items-end gap-[3px] opacity-30">
            {DECOY_RARITY.map((share, i) => <span key={i} className="flex-1 rounded-t-[3px] bg-white" style={{ height: `${share * 10}%` }} />)}
          </div>)}
      </Block>
    </div>
  );
}

export function BigDataReport({
  report,
  chapterNumber = 9,
  locked,
  lockSlot,
}: {
  report: BigDataReportData;
  chapterNumber?: number;
  locked?: boolean;
  lockSlot?: ReactNode;
}) {
  const { typeName, rarity, cohort, love, friendView } = report;
  return (
    <section className="min-w-0 break-words text-[#2E2E5C]">
      <div className="mb-4 flex items-center gap-3">
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[3px] border-[#2E2E5C] text-lg font-black">{chapterNumber}</span>
        <h2 className="text-[30px] font-black leading-tight text-[#2E2E5C] md:text-[36px]"><Phrase>{`${report.populationLabel}の中のあなた`}</Phrase></h2>
      </div>
      <p className="mb-4 text-sm text-[#2E2E5C]/70"><Phrase>{`ワタシのトリセツで診断した${report.populationLabel}のデータと、あなたの回答を比べました。`}</Phrase></p>
      <Image src="/result-upgrade/report-bigdata-scene.webp" alt="" width={1440} height={960}
        sizes="(min-width: 768px) 760px, (min-width: 420px) 388px, calc(100vw - 32px)"
        className="mx-auto mb-6 h-auto w-full max-w-[560px] md:max-w-[760px]" />

      <div className="space-y-8">
        {/* いちばんめずらしい強みのカード。未課金ではこれだけを見出しなしで見せる (2026-12-06 本人の指定)。
            完全版では「あなたのめずらしい強み」の 1 位としてまとめ、同じ 1 位を一覧でもう一度出さない
            (2026-12-10 本人「あなたの珍しい強みにして、まとめよう」)。 */}
        {locked ? (
          <>
            {/* PC では買った後の 1 位と同じく「文字 | 点の図」の 2 列にする (2026-12-10)。 */}
            <section className={`${whiteCard} md:grid md:grid-cols-[1fr_minmax(0,460px)] md:items-center md:gap-8`}>
              <div>
                <p className="text-[20px] font-black leading-snug md:text-[24px]"><Phrase>{`あなたの『${report.hero.label}』らしさは`}</Phrase></p>
                <p className={metric}>{report.hero.top}</p>
              </div>
              <DotGrid count={report.hero.count} seed={report.hero.seed} label={report.hero.caption} />
            </section>
            {lockSlot}
          </>
        ) : (
          <>
            <Block title="あなたのめずらしい強み">
              <div className="space-y-3">
                {/* PC では 1 位を「文字 | 点の図」の 2 列にし、点の図が横いっぱいに伸びて縦に長くならないようにする (2026-12-10 本人: 77)。 */}
                <div className={`${whiteCard} md:grid md:grid-cols-[1fr_minmax(0,460px)] md:items-center md:gap-8`}>
                  <div>
                    <div className="flex items-start gap-2">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-[#E2A92B] text-[14px] font-black">1</span>
                      <h5 className="text-[18px] font-black leading-snug"><Phrase>{report.hero.label}</Phrase></h5>
                    </div>
                    <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
                      <strong className={metric}>{report.hero.top}</strong>
                      {report.strengths[0]?.oneIn && <span className={caption}>{report.strengths[0].oneIn}</span>}
                    </div>
                  </div>
                  <DotGrid count={report.hero.count} seed={report.hero.seed} label={report.hero.caption} />
                  {/* 1 位は数字と点の図だけで見せる。説明と「こんな場面で光る」は置かない (2026-12-10 本人の指定)。 */}
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {report.strengths.slice(1).map((strength, i) => <StrengthCard key={strength.facet} strength={strength} rank={i + 2} />)}
                </div>
              </div>
              <p className={`mt-2 ${caption}`}><Phrase>「上位◯%」は、その持ち味が116万人の中でどれだけ強く出ているかの目安です。能力の優劣ではありません。</Phrase></p>
            </Block>

            {/* 「あなたの個性の強さ」は一旦出さない (2026-12-10 本人の指定)。計算 (report.individuality) は残してある。 */}

            {/* PC では相性と友達のカードを横に 2 枚並べる (2026-12-10 本人: 77)。 */}
            <div className="grid gap-8 md:grid-cols-2 md:gap-6">
            {love && (
              <Block title="あなたと相性の一番良い人は...">
                {/* 上の段: 左に相手のキャラの名前、右に相性の%と星。まん中に 2 人の絵。下の濃い帯に人数。
                    (2026-12-10 本人が見比べて選んだ形) */}
                <BestMatchFlipCard silhouette={love.partner.pairImage ?? love.partner.image}>
                <div className="overflow-hidden rounded-2xl border border-[#2E2E5C]/10 bg-white shadow-[0_2px_10px_rgba(42,58,92,0.08)]">
                  {/* 文字組みは「どれくらいめずらしい？」のカードにそろえる: 名前と数字を同じベースラインに (2026-12-10)。 */}
                  <div className="px-5 pt-5 md:px-7 md:pt-6">
                    <div className="flex items-baseline justify-between gap-3">
                      <strong className="text-[32px] font-black leading-none tracking-[0.02em] text-[#2E2E5C] md:text-[38px]">{love.partner.name}</strong>
                      <p className="flex shrink-0 items-baseline gap-1.5 leading-none">
                        <span className="text-[13px] font-bold text-[#8A8999]">相性</span>
                        <span className="text-[44px] font-black leading-none tracking-[-0.02em] text-[#EC6F9B] md:text-[52px]">{love.partner.percent}<span className="ml-0.5 text-[20px] tracking-normal">%</span></span>
                      </p>
                    </div>
                    <p className="mt-1.5 text-right text-[14px] leading-none tracking-[0.1em] text-[#E2A92B]" aria-label={`星${love.partner.stars}つ`}>
                      {"★".repeat(love.partner.stars)}<span className="text-[#2E2E5C]/15">{"★".repeat(Math.max(0, 5 - love.partner.stars))}</span>
                    </p>
                  </div>
                  {love.partner.pairImage ? (
                    <Image src={love.partner.pairImage} alt="" width={1200} height={800}
                      sizes="(min-width: 768px) 440px, calc(100vw - 64px)"
                      className="mx-auto h-auto w-full max-w-[440px] px-4" />
                  ) : (
                    <Image src={love.partner.image} alt="" width={240} height={240}
                      className="mx-auto my-3 h-40 w-40 rounded-2xl object-cover" />
                  )}
                  <p className="mt-1 flex flex-wrap items-baseline justify-center gap-x-3 gap-y-0.5 bg-[#2E2E5C] px-4 py-3 text-white">
                    <span className="text-[13px] font-bold opacity-80">{report.populationLabel}の中に</span>
                    <strong className="text-[26px] font-black leading-none">{love.people}</strong>
                    {love.oneIn ? <span className="text-[13px] font-bold opacity-80">{love.oneIn}</span> : null}
                  </p>
                </div>
                </BestMatchFlipCard>
              </Block>
            )}

            {friendView?.perceived[0] && (() => {
              // いちばん多く見られるタイプ 1 つだけ。相性のカードと同じ作りで、めくって見せる
              // (2026-12-10 本人: 情報は1つにしぼる、相性と同じ背景透過とめくる形、何を示しているか分かりやすく)。
              const top = friendView.perceived[0];
              return (
                <Block title="友達からは、どのタイプに見える？">
                  <BestMatchFlipCard silhouette={top.cutout ?? top.image} badge="友達の診断 No.1">
                    <div className="overflow-hidden rounded-2xl border border-[#2E2E5C]/10 bg-white shadow-[0_2px_10px_rgba(42,58,92,0.08)]">
                      <div className="px-5 pt-5 md:px-7 md:pt-6">
                        <p className="text-[13px] font-bold tracking-[0.04em] text-[#8A8999]"><Phrase>{`${typeName}の人を友達が診断すると、いちばん多いのは`}</Phrase></p>
                        <div className="mt-2 flex items-baseline justify-between gap-3">
                          <strong className="text-[32px] font-black leading-none tracking-[0.02em] text-[#2E2E5C] md:text-[38px]">{top.name}</strong>
                          <p className="flex shrink-0 items-baseline gap-1.5 leading-none">
                            <span className="text-[13px] font-bold text-[#8A8999]">友達の回答の</span>
                            <span className="text-[44px] font-black leading-none tracking-[-0.02em] text-[#EC6F9B] md:text-[52px]">{Number.parseInt(top.percent, 10)}<span className="ml-0.5 text-[20px] tracking-normal">%</span></span>
                          </p>
                        </div>
                      </div>
                      <Image src={top.cutout ?? top.image} width={600} height={600} alt="" sizes="240px"
                        className={`mx-auto my-2 h-auto w-[220px] md:w-[260px] ${top.cutout ? "" : "rounded-3xl"}`} />
                      <p className="mt-1 bg-[#2E2E5C] px-4 py-3 text-center text-[14px] font-bold text-white">
                        <Phrase>{`${typeName}の人の友達、${friendView.nLabel}の回答から`}</Phrase>
                      </p>
                    </div>
                  </BestMatchFlipCard>
                </Block>
              );
            })()}
            </div>

            {/* 相性・友達のカードと同じ作りで、めくって見せる (2026-12-10 本人「同じようにタップしてめくる形式に、デザインも最高品質に」)。 */}
            <Block title="あなたのタイプは、どれくらいめずらしい？">
              <BestMatchFlipCard badge="めずらしさ ランキング" shadow={
                <div aria-hidden className="pointer-events-none absolute inset-x-[12%] bottom-[22%] flex h-[46%] items-end gap-[3px] opacity-30">
                  {rarity.chart.map(({ share }, i) => (
                    <span key={i} className="flex-1 rounded-t-[3px] bg-white" style={{ height: `${(share / rarity.chart[0].share) * 100}%` }} />
                  ))}
                </div>
              }>
                <div className="overflow-hidden rounded-2xl border border-[#2E2E5C]/10 bg-white shadow-[0_2px_10px_rgba(42,58,92,0.08)]">
                  <div className="px-5 pt-5 md:px-7 md:pt-6">
                    {/* 上の文字組み: 前置き → タイプ名と割合を同じベースラインにそろえる (2026-12-10 本人「文字組みを整えて」)。 */}
                    <p className="text-[13px] font-bold tracking-[0.04em] text-[#8A8999]"><Phrase>{`${report.populationLabel}の中で、あなたのタイプは`}</Phrase></p>
                    <div className="mt-2 flex items-baseline justify-between gap-3 border-b border-[#2E2E5C]/10 pb-4">
                      <strong className="text-[32px] font-black leading-none tracking-[0.02em] text-[#2E2E5C] md:text-[38px]">{typeName}</strong>
                      <p className="flex shrink-0 items-baseline gap-1.5 leading-none">
                        <span className="text-[13px] font-bold text-[#8A8999]">全体の</span>
                        <span className="text-[44px] font-black leading-none tracking-[-0.02em] text-[#EC6F9B] md:text-[52px]">{rarity.percent.replace(/^約/, "").replace("%", "")}<span className="ml-0.5 text-[20px] tracking-normal">%</span></span>
                      </p>
                    </div>
                    <RarityBars bars={rarity.chart} description={`${typeName}は${rarity.percent}。${rarity.rank}`} />
                    <div className={`mt-1.5 mb-3 flex justify-between ${caption}`}><span>← 多い</span><span>めずらしい →</span></div>
                  </div>
                  <div className="bg-[#2E2E5C] px-4 py-3 text-center text-white">
                    {rarity.oneIn && <p className="text-[22px] font-black leading-tight">{rarity.oneIn}</p>}
                    <p className="mt-0.5 text-[13px] font-bold opacity-85"><Phrase>{rarity.rank}</Phrase></p>
                  </div>
                </div>
              </BestMatchFlipCard>
            </Block>

            {/* 「10の項目で見るあなた」は外した。上位%の項目が「あなたのめずらしい強み」と重なるため (2026-12-10 本人)。 */}

            {cohort && (
              <Block title={cohort.title}>
                <div className={whiteCard}>
                  <Body>{`${cohort.title.replace(/の中で$/, "")}（${cohort.nLabel}）と比べると`}</Body>
                  <ul className="mt-3 divide-y divide-[#2E2E5C]/10 border-y border-[#2E2E5C]/10">
                    {cohort.strengths.map(({ facet, label, top }) => (
                      <li key={facet} className="flex items-baseline justify-between gap-2 py-2.5 font-bold">
                        <Phrase>{label}</Phrase><strong className="shrink-0 text-[#EC6F9B]">{top}</strong>
                      </li>
                    ))}
                  </ul>
                  {cohort.typeShare && <div className="mt-3"><Body>{`${cohort.title.replace(/の中で$/, "")}の中でも、${typeName}は${cohort.typeShare.percent}${cohort.typeShare.oneIn ? `（${cohort.typeShare.oneIn}）` : ""}です。`}</Body></div>}
                </div>
              </Block>
            )}

            <Block title="ここまでのポイント">
              <ul className={`${card} space-y-2.5 bg-[#FFF8EC] font-bold`}>
                {report.summary.map((line) => (
                  <li key={line} className="flex gap-2"><span aria-hidden="true" className="text-[#E2A92B]">✓</span><Phrase>{line}</Phrase></li>
                ))}
              </ul>
            </Block>
          </>
        )}
      </div>
      {!locked && <p className={`body-gothic mt-4 ${caption}`}><Phrase>{report.sampleNote}</Phrase></p>}
    </section>
  );
}
