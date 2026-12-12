// /about と /about/method (日本語) で共通に使う、見た目の部品と定数。
//
// 区切り方は 16Personalities の記事を参考にした (構成と余白だけ。文言や絵は借りない):
//   淡い帯の冒頭 → 要点の箱 → 見出しと余白で区切る本文 → 左に線のある注記の箱。
// 文字の大きさは記事ページ (src/app/articles/[slug]/page.tsx) にそろえる:
//   大見出し 26〜36px / 節の見出し 20・24px / 小見出し 17・19px / 本文 15px / 箱の中 14px / 補足 12px。

import Link from "next/link";
import Image, { type StaticImageData } from "next/image";
import { phraseWrapJa } from "@/lib/ja-phrase";
import stepAnswer from "../../../public/mascot/diagnosis-step-1.webp";
import stepRead from "../../../public/mascot/diagnosis-step-2.webp";
import stepAsk from "../../../public/mascot/diagnosis-step-3.webp";

export const FONT_STACK =
  "var(--font-noto-sans), 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', Meiryo, sans-serif";
export const NAVY = "#2E2E5C";
export const BODY = "#4F4F6E";
export const WEAK = "#7A7A96";
export const ACCENT = "#5B5BEF";
export const RULE = "#E6E4F1";
export const PALT = '"palt"';
// 診断ページの冒頭と同じ、淡い紫の帯。
const BAND = "linear-gradient(180deg, #F6F4FD 0%, #EFECFA 100%)";
const BOX = "#F5F5F8";
// 診断ページの手順の表と同じ影 (近い影と遠い影を重ねて、紙が少し浮いて見える)。
const CARD_SHADOW_SP =
  "shadow-[0_1px_1px_rgba(46,46,92,0.03),0_6px_14px_-6px_rgba(46,46,92,0.10),0_22px_40px_-22px_rgba(46,46,92,0.22)]";
const CARD_SHADOW_PC =
  "md:shadow-[0_1px_1px_rgba(46,46,92,0.03),0_8px_18px_-8px_rgba(46,46,92,0.10),0_28px_52px_-26px_rgba(46,46,92,0.24)]";

// 節と節の区切りは、帯や線ではなく見出しと余白でつける。
export const SECTION_GAP = "mt-14 md:mt-20";

export function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="flex flex-1 flex-col bg-white [text-wrap:pretty]"
      style={{ fontFamily: FONT_STACK }}
    >
      {children}
    </div>
  );
}

// 冒頭: 淡い帯に、パンくず・ラベル・見出し・説明。下の端は少し傾けて切る。
export function PageHeader({
  crumbs,
  label,
  title,
  lead,
}: {
  crumbs: { label: string; href?: string }[];
  label: string;
  title: React.ReactNode;
  lead: string[];
}) {
  return (
    <header
      className="px-5 pb-16 pt-6 md:px-8 md:pb-24 md:pt-8"
      style={{
        background: BAND,
        clipPath:
          "polygon(0 0, 100% 0, 100% 86%, 96% 93%, 62% 98%, 4% 95%, 0 88%)",
      }}
    >
      <div className="mx-auto max-w-[760px]">
        <nav aria-label="パンくずリスト" className="text-[12px]">
          {crumbs.map((crumb, index) => (
            <span key={crumb.label}>
              {index > 0 && (
                <span
                  className="mx-2"
                  style={{ color: WEAK }}
                  aria-hidden="true"
                >
                  ›
                </span>
              )}
              {crumb.href ? (
                <Link
                  href={crumb.href}
                  className="underline-offset-4 hover:underline"
                  style={{ color: ACCENT }}
                >
                  {crumb.label}
                </Link>
              ) : (
                <span style={{ color: BODY }}>{crumb.label}</span>
              )}
            </span>
          ))}
        </nav>
        <p
          className="mt-5 inline-block rounded-full px-3 py-1 text-[12px] font-bold"
          style={{ background: "#E4E1F5", color: NAVY }}
        >
          {label}
        </p>
        <h1
          className="mt-3 text-[clamp(26px,7.2vw,36px)] font-bold leading-[1.5]"
          style={{ color: NAVY, fontFeatureSettings: PALT }}
        >
          {title}
        </h1>
        {lead.map((text) => (
          <p
            key={text}
            className="mt-4 text-[15px] leading-[2]"
            style={{ color: BODY }}
          >
            {text}
          </p>
        ))}
      </div>
    </header>
  );
}

// 要点の箱。太字の1文で言い切り、続けて中身を1文で足す。
export function SummaryBox({
  title,
  items,
}: {
  title: string;
  items: { lead: string; rest: string }[];
}) {
  return (
    <section
      aria-label={title}
      className="mt-8 rounded-[6px] px-5 py-6 md:mt-10 md:px-8 md:py-7"
      style={{ background: BOX }}
    >
      <h2
        className="text-[13px] font-bold tracking-[0.06em]"
        style={{ color: NAVY }}
      >
        {title}
      </h2>
      <ul className="mt-4 space-y-3.5">
        {items.map((item) => (
          <li key={item.lead} className="flex gap-3">
            <span
              aria-hidden="true"
              className="mt-[11px] h-[7px] w-[7px] shrink-0 rounded-full"
              style={{ background: ACCENT }}
            />
            {/* 短い文なので、文節で折り返して行の長さをそろえる (行末に「す。」だけが落ちないように)。 */}
            <p
              className="phrase-jp text-[14px] leading-[1.9]"
              style={{ color: BODY }}
            >
              <strong className="font-bold" style={{ color: NAVY }}>
                {phraseWrapJa(item.lead)}
              </strong>
              {phraseWrapJa(item.rest)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SectionHeading({ children }: { children: string }) {
  return (
    <h2
      className="phrase-jp text-[20px] font-bold leading-[1.5] md:text-[24px]"
      style={{ color: NAVY, fontFeatureSettings: PALT }}
    >
      {phraseWrapJa(children)}
    </h2>
  );
}

export function Para({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-4 text-[15px] leading-[2]" style={{ color: BODY }}>
      {children}
    </p>
  );
}

export function TextLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="mx-0.5 font-bold underline underline-offset-4"
      style={{ color: ACCENT }}
    >
      {children}
    </Link>
  );
}

// 本文の中で引く、実際の質問文。
export function Quote({ children }: { children: string }) {
  return (
    <q className="mx-0.5 font-bold" style={{ color: NAVY }}>
      {children}
    </q>
  );
}

export function SceneImage({
  src,
  alt,
  priority,
}: {
  src: StaticImageData;
  alt: string;
  priority?: boolean;
}) {
  return (
    <div className="mx-auto mt-8 max-w-[480px]">
      <Image
        src={src}
        alt={alt}
        sizes="(min-width: 768px) 480px, calc(100vw - 40px)"
        priority={priority}
        className="h-auto w-full"
      />
    </div>
  );
}

// 左に線のある注記の箱。
export function NoteBox({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <aside
      className="mt-8 border-l-4 px-5 py-5 md:px-7 md:py-6"
      style={{ background: "#EEF0FB", borderColor: ACCENT }}
    >
      <p className="text-[14px] leading-[1.9]" style={{ color: BODY }}>
        <strong className="font-bold" style={{ color: NAVY }}>
          {label}：
        </strong>
        {children}
      </p>
    </aside>
  );
}

// 小見出しと段落で並べる。区切りは線ではなく余白でつける。
export function TermRows({
  rows,
}: {
  rows: { term: string; body: React.ReactNode }[];
}) {
  return (
    <div className="mt-8 space-y-7 md:mt-10 md:space-y-8">
      {rows.map((row) => (
        <div key={row.term}>
          <h3
            className="text-[17px] font-bold leading-snug md:text-[19px]"
            style={{ color: NAVY, fontFeatureSettings: PALT }}
          >
            {row.term}
          </h3>
          <div className="mt-2 text-[15px] leading-[2]" style={{ color: BODY }}>
            {row.body}
          </div>
        </div>
      ))}
    </div>
  );
}

const STEPS: { art: StaticImageData; title: string; body: string }[] = [
  {
    art: stepAnswer,
    title: "自分で答える",
    body: "50問で、3分ほどです。答え終わると、32タイプのどれに当たるかが分かります。",
  },
  {
    art: stepAsk,
    title: "友達に頼む",
    body: "リンクを送るだけです。友達は「〇〇さんは、グループでも積極的に意見を言うほうだ」のような30問に、5分ほどで答えます。",
  },
  {
    art: stepRead,
    title: "並べて読む",
    body: "同じ10の小項目で、自分の点数と友達の点数を並べます。ずれているところが、自分の知らないワタシです。",
  },
];

// 診断ページの手順と同じ絵と表。
export function StepsCard() {
  return (
    <ol
      className={`mt-8 rounded-[20px] border bg-white md:grid md:grid-cols-3 md:gap-5 md:rounded-none md:border-0 md:bg-transparent ${CARD_SHADOW_SP} md:shadow-none`}
      style={{ borderColor: RULE }}
    >
      {STEPS.map((step, index) => (
        <li
          key={step.title}
          className={`relative flex items-start gap-4 px-4 py-5 md:block md:rounded-[24px] md:border md:bg-white md:p-3 ${CARD_SHADOW_PC}`}
          style={{ borderColor: RULE }}
        >
          {index > 0 && (
            <span
              aria-hidden="true"
              className="absolute left-[96px] right-0 top-0 h-px md:hidden"
              style={{ background: "#EDECF5" }}
            />
          )}
          <div className="flex h-[64px] w-[64px] shrink-0 items-center justify-center rounded-[14px] bg-[linear-gradient(160deg,#F7F5FE_0%,#E9E6F9_100%)] md:h-[150px] md:w-full md:rounded-[16px]">
            <Image
              src={step.art}
              alt=""
              width={480}
              height={480}
              sizes="(min-width: 768px) 120px, 56px"
              className="h-[56px] w-[56px] object-contain md:h-[120px] md:w-[120px]"
            />
          </div>
          <div className="min-w-0 md:px-3 md:pb-4 md:pt-4">
            <h3
              className="text-[15px] font-bold leading-snug md:text-[17px]"
              style={{ color: NAVY, fontFeatureSettings: PALT }}
            >
              {step.title}
            </h3>
            <p
              className="mt-1.5 text-[14px] leading-[1.9] md:mt-2"
              style={{ color: BODY }}
            >
              {step.body}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

// 別ページへ進む、枠だけのボタン。
export function OutlineButton({
  href,
  children,
}: {
  href: string;
  children: string;
}) {
  return (
    <div className="mt-8 text-center">
      <Link
        href={href}
        className="inline-block rounded-full border bg-white px-8 py-3.5 text-[15px] font-bold transition-colors hover:bg-[#F7F6FE]"
        style={{ color: ACCENT, borderColor: "#CFCDF2" }}
      >
        {children}
      </Link>
    </div>
  );
}

// 締め: 要点の箱と同じ地色の箱に、診断のボタン。
export function ClosingCta({ title, note }: { title: string; note: string }) {
  return (
    <section
      className="mt-16 rounded-[6px] px-5 py-10 text-center md:mt-24 md:py-12"
      style={{ background: BOX }}
    >
      <p
        className="phrase-jp text-[18px] font-bold leading-[1.6] md:text-[20px]"
        style={{ color: NAVY, fontFeatureSettings: PALT }}
      >
        {phraseWrapJa(title)}
      </p>
      <p className="mt-2 text-[14px]" style={{ color: BODY }}>
        {note}
      </p>
      <Link
        href="/diagnosis"
        className="sora-cta mt-6 inline-block w-full max-w-[380px] rounded-full px-10 py-4 text-center text-[18px] font-bold transition-all duration-150 hover:translate-y-px active:translate-y-0.5"
        style={{ boxShadow: "0 8px 20px rgba(91,91,239,0.30)" }}
      >
        無料で診断をはじめる →
      </Link>
    </section>
  );
}
