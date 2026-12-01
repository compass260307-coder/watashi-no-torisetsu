// 日本語・友達0人の招待カードの上半分 (見出し「友達から見たあなたは？」・見本リンク・フェルトの絵)。
// 出し分けの challenge (lib/tako-invite-card-look.ts) では、見出しを「友達は、あなたを何%分かってる？」、
// 絵をフェルトの封筒 (紙ひこうき) にする。並び・大きさは同じ。
// 友達診断ページ (TakoFriendTabs) と、自己診断結果ページの招待カード (ResultInviteCard) で
// 同じ見た目を使うために切り出したもの。
//
// 左寄せ。見出しの右の空きいっぱいにイラストを出す。文字の行は折り返さず、
// イラストが残りの幅に合わせて伸縮する (上限 160px / sm 以上 180px)。

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { versionCharacterAssetPath } from "@/lib/character-image";
import type { TakoInviteCardLook } from "@/lib/tako-invite-card-look";
import challengeEnvelope from "../../../public/empty-states/tako-invite-challenge-envelope.webp";
import friendsWaiting from "../../../public/empty-states/tako-friends-waiting-felt.png";

// 見本のカードに出すキャラクター (見本ページ = ゆいさんから見た「フェススター」と同じ)。
const SAMPLE_CUT = versionCharacterAssetPath("/characters/cut/seal_R.webp");

function Sparkle({ className, delay }: { className: string; delay?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`invite-sample-twinkle absolute ${className}`}
      style={delay ? { animationDelay: delay } : undefined}
      fill="currentColor"
    >
      <path d="M12 0c1 6.500 4.500 11 12 12-7.500 1-11 5.500-12 12-1-6.500-4.500-11-12-12 7.500-1 11-5.500 12-12z" />
    </svg>
  );
}

/**
 * 出し分けの新しい見た目 (lib/tako-invite-card-look.ts の sample)。
 * 届く結果の見本 (押すと見本ページ) と、まだ開いていない「あなたは？？？」の札。
 */
function SampleInviteHeader({ titleId, demoHref }: { titleId: string; demoHref?: string }) {
  const cardClass =
    "relative block rounded-[22px] bg-gradient-to-br from-[#7AD3EA] via-[#58BBD6] to-[#3C9CC6] shadow-[0_14px_28px_rgba(60,156,198,0.42)] outline-none focus-visible:ring-2 focus-visible:ring-[#5B5BEF]/60 focus-visible:ring-offset-2";
  const card: ReactNode = (
    <>
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1/2 rounded-t-[22px] bg-gradient-to-b from-white/25 to-transparent" />
      <Sparkle className="right-3 top-2.5 h-3.5 w-3.5 text-white" />
      <Sparkle className="left-[clamp(94px,31vw,116px)] top-2 h-2.5 w-2.5 text-[#FFF3A6]" delay=".6s" />
      <Sparkle className="bottom-7 right-4 h-3 w-3 text-white/90" delay="1.1s" />
      {/* 大きさと左の空きは画面の幅に合わせる (320px 幅の端末でも、タイプ名がカードに収まるように) */}
      <Image
        src={SAMPLE_CUT}
        alt=""
        width={343}
        height={343}
        sizes="140px"
        priority
        className="invite-sample-float absolute -left-2 -top-7 h-[clamp(112px,37.3vw,140px)] w-[clamp(112px,37.3vw,140px)] select-none drop-shadow-[0_8px_10px_rgba(20,70,100,0.35)]"
      />
      <span className="relative block pb-7 pl-[clamp(104px,34.7vw,130px)] pr-4 pt-4 text-white">
        <span className="block whitespace-nowrap text-[clamp(10px,3.07vw,11.5px)] font-black">ゆいさんから見たあなた</span>
        <span className="mt-0.5 block whitespace-nowrap text-[clamp(19px,6.4vw,24px)] font-black leading-[1.15] [text-shadow:0_2px_0_rgba(30,90,125,0.35)]">
          フェススター
        </span>
        <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[12px] font-black leading-none text-[#2E86AE] shadow-[0_2px_0_rgba(30,90,125,0.25)]">
          理解度
          <span className="text-[15px]">89</span>%
        </span>
      </span>
    </>
  );
  return (
    <div className="text-left">
      <h2
        id={titleId}
        className="whitespace-nowrap pr-10 text-[clamp(19px,5.8vw,22px)] font-black leading-[1.3] text-[#2E2E5C] md:text-[26px]"
      >
        友達から見たあなたは？
      </h2>
      <div className="mx-auto max-w-[420px]">
        <div className="mt-8 -rotate-[1.5deg]">
          {demoHref ? (
            <Link href={demoHref} aria-label="結果の見本を見る" className={cardClass}>
              {card}
            </Link>
          ) : (
            <div className={cardClass}>{card}</div>
          )}
        </div>
        {/* カードの下の帯: 左に一言、右に「あなたは？？？」の札 (見本のカードに少し重ねる) */}
        <div className="relative z-[1] mt-2.5 flex items-start justify-between gap-2 pl-0.5">
          <p className="pt-0.5 text-[clamp(11px,3.3vw,12.5px)] font-black leading-[1.55] text-[#5B5BEF]">
            友達1人が答えると、
            <br />
            あなたの結果が届きます
          </p>
          <div
            aria-hidden="true"
            className="invite-sample-question -mt-6 flex shrink-0 items-center gap-2 rounded-[16px] border-2 border-dashed border-[#5B5BEF] bg-white py-1.5 pl-2 pr-3 shadow-[0_10px_22px_rgba(91,91,239,0.26)]"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EEEEFF] text-[20px] font-black leading-none text-[#5B5BEF]">
              ?
            </span>
            <span className="whitespace-nowrap text-[11px] font-black leading-[1.3] text-[#2E2E5C]">
              あなたは
              <br />
              <span className="text-[15px] tracking-[0.1em] text-[#5B5BEF]">？？？</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TakoEmptyInviteHeader({
  titleId,
  demoHref,
  look = "classic",
}: {
  /** ダイアログの aria-labelledby に渡す見出しの id。 */
  titleId: string;
  /** 「結果の見本を見る」の行き先。省略時はリンクを出さない。 */
  demoHref?: string;
  /** 見た目の出し分け (lib/tako-invite-card-look.ts)。省略時は従来の見た目。 */
  look?: TakoInviteCardLook;
}) {
  if (look === "sample") {
    return <SampleInviteHeader titleId={titleId} demoHref={demoHref} />;
  }
  const challenge = look === "challenge";
  const art = challenge ? challengeEnvelope : friendsWaiting;
  return (
    <div className="text-left">
      {/* 見出しと見本リンクを1列にまとめ、イラストと上下中央でそろえる (カード上部を詰めるため) */}
      <div className="flex items-center gap-3">
        <div className="shrink-0">
          <h2
            id={titleId}
            className="whitespace-nowrap text-[clamp(22px,7vw,26px)] font-black leading-[1.3] text-[#2E2E5C] md:text-[28px]"
          >
            {challenge ? (
              <>
                友達は、あなたを
                <br className="sm:hidden" />
                何%分かってる？
              </>
            ) : (
              <>
                友達から見た
                <br className="sm:hidden" />
                あなたは？
              </>
            )}
          </h2>
          {demoHref ? (
            <Link
              href={demoHref}
              className="-ml-2 mt-1 inline-flex items-center gap-0.5 rounded-full px-2 py-1 text-[13px] font-black text-[#5B5BEF] hover:bg-[#F4F4FF]"
            >
              結果の見本を見る
              <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m8 5 5 5-5 5" />
              </svg>
            </Link>
          ) : null}
        </div>
        <div className="flex min-w-0 flex-1 justify-end">
          <Image
            src={art}
            alt=""
            aria-hidden="true"
            width={art.width}
            height={art.height}
            sizes="(min-width: 640px) 180px, 40vw"
            className="h-auto w-full max-w-[160px] select-none sm:max-w-[180px]"
          />
        </div>
      </div>
    </div>
  );
}
