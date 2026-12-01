"use client";

// 自己分析「深掘り」セクション (/me/[token] 結果ページ)。
//
// 設計方針:
//   - 2026-07-14: タブ切替を廃止し、全カテゴリ (恋愛/キャリア/成長/相性) を縦積みで表示。
//     解放済みカテゴリは小見出し + 一文 + 挿絵 + 本文を順に並べる。未解放 (課金ゲート) の
//     カテゴリは「関係別の見られ方」(PartTwoSections RelationsLocked) と同じ体裁 ——
//     色付きの鍵円を横並び + 中央に解除カード —— に集約する (同一カードを何枚も積まない)。
//   - ★本文データ (TYPE_DEEP_DIVE / LOVE_BY_TYPE_32 / CAREER_BY_TYPE_32) は
//     ここで import しない。import するとバンドルに全本文が同梱され課金ゲートが無意味に
//     なるため、サーバ (/me) が resolveDeepDiveSections() で「許可されたぶんだけ」解決し、
//     props (sections) で渡す。未解放カテゴリは body=null / locked=true で来る。

import type { ReactNode } from "react";
import { SmoothImage } from "@/components/ui/SmoothImage";
import type {
  DeepDiveTabKey,
  ResolvedDeepDiveSection,
} from "@/lib/deep-dive-resolve";
import { PaywallScrollButton } from "@/components/result/PaywallScrollButton";
import { LOCK_GIFT_CTA, UNLOCK_GIFT_CTA, type LockCtaStyle } from "@/lib/lock-cta-style";
import { LockGiftBody, LockGiftTitle, LockUnlockTitle } from "@/components/result/LockGiftText";
import { LockBadgeGlyph } from "@/components/result/LockBadgeGlyph";
import { ResultItemGrid } from "@/components/result/ResultItemGrid";
import {
  ResultReadMarker,
  isResultReadChapter,
} from "@/components/result/ResultReadMarker";
import {
  CAREER_FIT_DECOY_ITEMS,
  CAREER_RELATIONS_DECOY_ITEMS,
  LOVE_ENDURE_DECOY_ITEMS,
  LOVE_PAYOFF_DECOY_ITEMS,
} from "@/lib/result-item-decoys";
import type { AppResultLocale } from "@/i18n/result";

// ※「みんなの目」(他己) は /tako/[token] へ移設。ここは自己深掘りのみ。

// 鍵アイコン (関係別の見られ方 RelationsLocked と同一形状)。
function LockGlyph({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="4" y="10" width="16" height="11" rx="2.5" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

// ロック円の枠色 (関係別の見られ方と同系統: 水色 / 緑 / ピンク)。
const LOCK_COLORS: Record<string, string> = {
  career: "#56BFE8",
  growth: "#4CAF7D",
  aisho: "#F48BAE",
  love: "#F2C14E",
};

// ロック時に後ろへ透かす見本 (デコイ)。★課金後の本文ではない (本物はサーバでフェイルクローズ
// 済み・payload に載っていない)。
// 日本語は lib/result-item-decoys の「見出し + 結論の一行 + 本文」(課金後と同じ形・同じ量) を使う。
// 他言語は従来どおり「見出し + 1行」で、このファイルに置いている。
const EN_LOVE_DECOY_ITEMS: { heading: string; body: string }[] = [
  { heading: "Letting care feel effortless", body: "Closeness can deepen even when you are not trying to earn it." },
  { heading: "Saying what you need", body: "Clear wishes give the other person a real chance to care for you well." },
  { heading: "Making room for silence", body: "A quiet day does not automatically mean the relationship has changed." },
  { heading: "Keeping generosity mutual", body: "Wanting care in return is part of a healthy relationship, not a failure of kindness." },
  { heading: "Trusting what is consistent", body: "Small repeated actions can say more than one dramatic reassurance." },
];

const EN_LOVE_ENDURE_DECOY_ITEMS: { heading: string; body: string }[] = [
  { heading: "What “I’m fine” may be holding", body: "A partner can stay quiet because the relationship matters, not because nothing is wrong." },
  { heading: "Where patience starts to wear thin", body: "The moments that create unspoken strain often follow a recognizable pattern." },
  { heading: "The signal worth noticing early", body: "A small change in tone can reveal a need before it turns into distance." },
  { heading: "One question that restores trust", body: "A gentle check-in can turn private frustration into something you solve together." },
];

const EN_CAREER_FIT_DECOY_ITEMS: { heading: string; body: string }[] = [
  { heading: "Building something from zero", body: "Some personalities thrive when there is no fixed answer and judgment has room to work." },
  { heading: "Your best role on a team", body: "Leading from the front and strengthening from behind require different kinds of energy." },
  { heading: "Depth or variety", body: "The right balance between specialization and range changes how sustainable work feels." },
  { heading: "The environment that drains you", body: "Workplaces that slowly reduce your motivation tend to share a few clear traits." },
];

const EN_CAREER_RELATIONS_DECOY_ITEMS: { heading: string; body: string }[] = [
  { heading: "The distance that suits you", body: "Your best working relationships are neither closer nor colder than you can sustain." },
  { heading: "Drawing a line around requests", body: "The right wording helps you protect capacity without damaging trust." },
  { heading: "Working beside a difficult person", body: "A deliberate distance can reduce friction without requiring false closeness." },
  { heading: "What the team quietly relies on", body: "An ordinary habit of yours may already be supporting everyone around you." },
];

const ID_LOVE_DECOY_ITEMS: { heading: string; body: string }[] = [
  { heading: "Menerima perhatian tanpa harus berusaha keras", body: "Kedekatan dapat tumbuh meski Anda tidak selalu mencoba membuktikan diri." },
  { heading: "Mengatakan apa yang Anda butuhkan", body: "Keinginan yang jelas memberi pasangan kesempatan untuk menyayangi Anda dengan tepat." },
  { heading: "Memberi ruang bagi keheningan", body: "Hari yang tenang tidak otomatis berarti hubungan telah berubah." },
  { heading: "Menjaga perhatian tetap seimbang", body: "Mengharapkan perhatian kembali adalah bagian wajar dari hubungan yang sehat." },
];

const ID_LOVE_ENDURE_DECOY_ITEMS: { heading: string; body: string }[] = [
  { heading: "Hal yang tersembunyi di balik ‘aku baik-baik saja’", body: "Pasangan bisa memilih diam karena hubungan ini penting, bukan karena tidak ada masalah." },
  { heading: "Saat kesabaran mulai menipis", body: "Momen yang menciptakan beban tak terucap sering memiliki pola yang dapat dikenali." },
  { heading: "Tanda yang perlu disadari lebih awal", body: "Perubahan kecil dalam nada bicara dapat menunjukkan kebutuhan sebelum berubah menjadi jarak." },
  { heading: "Pertanyaan yang memulihkan kepercayaan", body: "Percakapan lembut dapat mengubah rasa kesal menjadi sesuatu yang diselesaikan bersama." },
];

const ID_CAREER_FIT_DECOY_ITEMS: { heading: string; body: string }[] = [
  { heading: "Membangun sesuatu dari nol", body: "Sebagian orang berkembang ketika tidak ada jawaban tetap dan penilaian pribadi mendapat ruang." },
  { heading: "Peran terbaik Anda dalam tim", body: "Memimpin dari depan dan menguatkan dari belakang membutuhkan energi yang berbeda." },
  { heading: "Kedalaman atau variasi", body: "Keseimbangan antara spesialisasi dan keluasan memengaruhi keberlanjutan kerja." },
  { heading: "Lingkungan yang menguras energi", body: "Tempat kerja yang perlahan mengurangi motivasi biasanya memiliki ciri yang jelas." },
];

const ID_CAREER_RELATIONS_DECOY_ITEMS: { heading: string; body: string }[] = [
  { heading: "Jarak kerja yang paling cocok", body: "Hubungan kerja terbaik tidak lebih dekat atau lebih dingin daripada yang dapat Anda jaga." },
  { heading: "Menetapkan batas pada permintaan", body: "Pilihan kata yang tepat membantu menjaga kapasitas tanpa merusak kepercayaan." },
  { heading: "Bekerja dengan orang yang sulit", body: "Jarak yang disengaja dapat mengurangi gesekan tanpa memaksakan kedekatan palsu." },
  { heading: "Hal yang diam-diam diandalkan tim", body: "Kebiasaan yang terasa biasa bagi Anda mungkin sudah menopang orang-orang di sekitar." },
];

const KO_LOVE_DECOY_ITEMS: { heading: string; body: string }[] = [
  {
    heading: "애쓰지 않고 곁에 있는 날",
    body: "가끔은 무언가를 해 주려 하지 말고, 그저 옆에 있어 보세요. 그것만으로 전해지는 마음이 있어요.",
  },
  {
    heading: "사랑받으려고 너무 애쓰지 않기",
    body: "열심히 맞춰 주지 않아도, 당신의 존재 자체에서 편안함을 느끼는 사람은 분명 있어요.",
  },
  {
    heading: "바라는 것을 말로 전하기",
    body: "알아주기를 기다리기보다 ‘이렇게 해 주면 기쁠 것 같아’라고 먼저 말해 보는 연습을 해 보세요.",
  },
  {
    heading: "보답을 바라는 나를 탓하지 않기",
    body: "돌려받고 싶다는 마음은 자연스러워요. 관계에 진심으로 임하고 있다는 증거이기도 해요.",
  },
  {
    heading: "상대의 침묵을 두려워하지 않기",
    body: "연락이 적은 날이 있어도 당신을 향한 마음까지 줄었다는 뜻은 아니에요.",
  },
];

const KO_LOVE_ENDURE_DECOY_ITEMS: { heading: string; body: string }[] = [
  {
    heading: "상대가 말하지 못한 작은 불편함",
    body: "관계를 소중히 여기기 때문에 바로 말하지 못하고 삼키는 마음이 있어요.",
  },
  {
    heading: "안심시키고 싶지만 어려운 순간",
    body: "상대가 같은 말을 반복하면서도 어떻게 전해야 좋을지 고민하는 지점이 있어요.",
  },
  {
    heading: "둘만의 속도를 맞추는 방법",
    body: "좋아하는 마음이 있어도 서로의 속도가 다르면 말없이 참는 일이 생길 수 있어요.",
  },
  {
    heading: "말없이 참는 대신 신뢰를 쌓는 질문",
    body: "먼저 가볍게 물어보는 한마디가 상대의 침묵을 풀어 줄 수 있어요.",
  },
];

const KO_CAREER_FIT_DECOY_ITEMS: { heading: string; body: string }[] = [
  {
    heading: "처음부터 만들어 가는 일",
    body: "정해진 답이 없는 곳에서 스스로 판단하며 형태를 만드는 방식이 잘 맞을 수 있어요.",
  },
  {
    heading: "팀에서 맡기 좋은 역할",
    body: "앞에서 이끄는지, 뒤에서 받쳐 주는지에 따라 당신의 강점이 살아나는 자리가 달라져요.",
  },
  {
    heading: "깊이 파고드는 전문 분야",
    body: "한 분야를 깊게 익히는 방식과 폭넓게 다루는 방식 중 더 잘 맞는 쪽이 있어요.",
  },
  {
    heading: "피하는 편이 좋은 환경",
    body: "당신의 에너지를 서서히 소모시키는 조직에는 분명한 공통점이 있어요.",
  },
];

// 「직장에서의 인간관계」ロック用デコイ (★本文ではない)。日本語版 CAREER_RELATIONS_DECOY_ITEMS と同じ4項目。
const KO_CAREER_RELATIONS_DECOY_ITEMS: { heading: string; body: string }[] = [
  {
    heading: "나에게 맞는 거리감",
    body: "너무 가깝지도, 너무 멀지도 않게. 내가 가장 편하게 있을 수 있는 거리에는 유형이 있어요.",
  },
  {
    heading: "부탁에 선을 긋는 법",
    body: "거절하지 못하고 떠안기 전에, 내 성격에 맞는 거절 방법을 알아 두면 좋아요.",
  },
  {
    heading: "안 맞는 사람과 함께 일하는 요령",
    body: "도저히 안 맞는 그 사람과, 지치지 않고 함께 일하기 위한 거리 두는 법이 있어요.",
  },
  {
    heading: "주변이 조용히 도움받고 있는 부분",
    body: "내가 생각하는 것보다, 팀은 나의 그 움직임에 많이 기대고 있어요.",
  },
];

type DecoyItem = { heading: string; lead?: string; body: string };

// 深掘りの課金ゲートブロックのロック表示 (恋愛 payoff /「恋人が密かに我慢していること」/
// キャリアの「合った働き方・避けたほうがいい職場」「職場の人間関係」で共用)。
// ぼかしたダミー本文の上に解除カードを重ねる (嫌われやすい性格ブロックと同じ構図)。
// ダミーはカードの上下に溢れる長さにして「裏にたくさんコンテンツがある」感を出す。
// 本物の本文はここに載っていない (サーバでフェイルクローズ済み)。
function LockedBlock({
  decoyItems,
  cardCopy,
  source,
  locale,
  lockStyle = "lock",
}: {
  decoyItems: DecoyItem[];
  cardCopy: ReactNode;
  source: string;
  locale: AppResultLocale;
  lockStyle?: LockCtaStyle;
}) {
  // 贈り物の見せ方（lib/lock-cta-style.ts、見本）は日本語だけ。
  const gift = lockStyle === "gift" && locale === "ja";
  const hybrid = lockStyle === "unlock" && locale === "ja";
  // lead つきの見本 (日本語) は、課金後と同じ部品で組んでからぼかす。
  const fullItems = decoyItems.filter(
    (it): it is DecoyItem & { lead: string } => typeof it.lead === "string",
  );
  return (
    <div className="relative overflow-hidden rounded-2xl">
      {/* 後ろに透ける見本 (高さの土台・デコイ)。本文ではない。 */}
      {fullItems.length === decoyItems.length ? (
        <div
          aria-hidden="true"
          className="select-none px-1 py-2 opacity-60 blur-[3px]"
        >
          <ResultItemGrid items={fullItems} />
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="select-none grid grid-cols-1 gap-x-10 gap-y-4 px-1 py-2 blur-[3px] md:grid-cols-2"
        >
          {decoyItems.map((it, i) => (
            <div key={i}>
              <p className="mb-1 text-[16px] font-black text-[#2E2E5C]/55">
                {it.heading}
              </p>
              <p className="body-gothic text-[15px] leading-[1.55] text-[#1A1A1A]/45">
                {it.body}
              </p>
            </div>
          ))}
        </div>
      )}
      {/* 中央の解除カード。スマホは参考UIに合わせて画面幅の約8割・低めの高さにし、
          md+ は従来サイズを維持する。 */}
      <div className="absolute inset-0 flex items-center justify-center p-3">
        <div className="result-themed-lock-card relative w-[84%] max-w-[320px] rounded-xl border border-[#E3E6F5] border-t-[3px] border-t-[#5B5BEF] bg-white/95 px-4 pb-5 pt-7 text-center shadow-[0_12px_36px_rgba(46,46,92,0.18)] backdrop-blur-sm md:w-full md:max-w-[420px] md:px-6 md:pb-9 md:pt-10">
          <span className="result-themed-lock-badge absolute -top-4 left-1/2 flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full bg-[#5B5BEF] text-white">
            <LockBadgeGlyph style={gift ? "gift" : "lock"} size={14} />
          </span>
          <p className="mb-2 text-[16px] font-black text-[#2E2E5C] md:text-[19px]">
            {locale === "en"
              ? "Unlock now"
              : locale === "id"
                ? "Buka sekarang"
              : locale === "ko"
                ? "지금 잠금 해제"
                : gift
                  ? <LockGiftTitle />
                  : hybrid
                  ? <LockUnlockTitle />
                  : "今すぐロックを解除"}
          </p>
          <p className="mb-4 text-[11px] font-bold leading-[1.55] text-[#2E2E5C]/65 md:mb-6 md:text-[13px] md:leading-relaxed">
            {gift ? <LockGiftBody source={source} /> : cardCopy}
          </p>
          <PaywallScrollButton
            source={source}
            className="result-themed-cta flex w-full items-center justify-center rounded-full bg-[#5B5BEF] px-4 py-2.5 text-[12px] font-black text-white shadow-[0_4px_0_#3d3dc4] transition-all hover:translate-y-0.5 hover:shadow-[0_2px_0_#3d3dc4] md:px-6 md:py-3 md:text-[13px]"
          >
            {locale === "en"
              ? "See the complete result"
              : locale === "id"
                ? "Lihat hasil lengkap"
              : locale === "ko"
                ? "지금 확인하기"
                : gift
                  ? LOCK_GIFT_CTA
                  : hybrid
                  ? UNLOCK_GIFT_CTA
                  : "今すぐアクセス"}
          </PaywallScrollButton>
        </div>
      </div>
    </div>
  );
}

// ロック中ブロックの見出し → デコイ/カード文言/計測 source。
// サーバ (deep-dive-resolve) が返す locked ブロックの heading をキーに表示を組む。
const LOCKED_BLOCK_CONFIG: Record<
  string,
  { decoyItems: DecoyItem[]; cardCopy: ReactNode; source: string }
> = {
  あなたを好きになった人が読むトリセツ: {
    decoyItems: LOVE_PAYOFF_DECOY_ITEMS,
    cardCopy: (
      <>
        ここから先には、<span className="inline-block">あなたの恋愛の続きが書かれています。</span>
      </>
    ),
    source: "love_payoff_card",
  },
  恋人が密かに我慢していること: {
    decoyItems: LOVE_ENDURE_DECOY_ITEMS,
    cardCopy: (
      <>
        ここから先には、<span className="inline-block">恋人が言えずにいる気持ちが書かれています。</span>
      </>
    ),
    source: "love_endure_card",
  },
  "あなたに合った働き方・避けたほうがいい職場": {
    decoyItems: CAREER_FIT_DECOY_ITEMS,
    cardCopy: (
      <>
        ここから先には、<span className="inline-block">あなたに合う働き方と</span><span className="inline-block">避けたい職場が書かれています。</span>
      </>
    ),
    source: "career_fit_card",
  },
  職場の人間関係: {
    decoyItems: CAREER_RELATIONS_DECOY_ITEMS,
    cardCopy: (
      <>
        ここから先には、<span className="inline-block">職場の人間関係のつくり方が書かれています。</span>
      </>
    ),
    source: "career_relations_card",
  },
};

const EN_LOCKED_BLOCK_CONFIG: typeof LOCKED_BLOCK_CONFIG = {
  "A manual for someone who falls for you": {
    decoyItems: EN_LOVE_DECOY_ITEMS,
    cardCopy: <>Unlock the Complete Edition to learn how someone can love you well.</>,
    source: "love_payoff_card",
  },
  "What your partner may be quietly putting up with": {
    decoyItems: EN_LOVE_ENDURE_DECOY_ITEMS,
    cardCopy: <>Unlock the Complete Edition to see what a partner may find difficult to say.</>,
    source: "love_endure_card",
  },
  "Work styles that fit you — and workplaces to avoid": {
    decoyItems: EN_CAREER_FIT_DECOY_ITEMS,
    cardCopy: <>Unlock the Complete Edition to find the work styles and environments that fit you.</>,
    source: "career_fit_card",
  },
  "Relationships at work": {
    decoyItems: EN_CAREER_RELATIONS_DECOY_ITEMS,
    cardCopy: <>Unlock the Complete Edition to understand your healthiest way of working with people.</>,
    source: "career_relations_card",
  },
};

const ID_LOCKED_BLOCK_CONFIG: typeof LOCKED_BLOCK_CONFIG = {
  "Panduan bagi orang yang menyukai Anda": {
    decoyItems: ID_LOVE_DECOY_ITEMS,
    cardCopy: <>Buka Edisi Lengkap untuk memahami cara seseorang dapat menyayangi Anda dengan baik.</>,
    source: "love_payoff_card",
  },
  "Hal yang mungkin diam-diam ditahan pasangan": {
    decoyItems: ID_LOVE_ENDURE_DECOY_ITEMS,
    cardCopy: <>Buka Edisi Lengkap untuk melihat hal yang mungkin sulit diucapkan pasangan.</>,
    source: "love_endure_card",
  },
  "Gaya kerja yang cocok dan lingkungan yang perlu dihindari": {
    decoyItems: ID_CAREER_FIT_DECOY_ITEMS,
    cardCopy: <>Buka Edisi Lengkap untuk menemukan gaya dan lingkungan kerja yang paling cocok.</>,
    source: "career_fit_card",
  },
  "Hubungan di tempat kerja": {
    decoyItems: ID_CAREER_RELATIONS_DECOY_ITEMS,
    cardCopy: <>Buka Edisi Lengkap untuk memahami cara membangun hubungan kerja yang sehat.</>,
    source: "career_relations_card",
  },
};

// 説明文は日本語版と同じ「ここから先には、〜が書かれています。」の型。
const KO_LOCKED_BLOCK_CONFIG: typeof LOCKED_BLOCK_CONFIG = {
  "나를 좋아하게 된 사람이 읽는 사용설명서": {
    decoyItems: KO_LOVE_DECOY_ITEMS,
    cardCopy: (
      <>
        여기서부터는 <span className="inline-block">내 연애의 다음 이야기가 담겨 있어요.</span>
      </>
    ),
    source: "love_payoff_card",
  },
  "연인이 조용히 참고 있는 것": {
    decoyItems: KO_LOVE_ENDURE_DECOY_ITEMS,
    cardCopy: (
      <>
        여기서부터는 <span className="inline-block">연인이 말하지 못한 마음이 담겨 있어요.</span>
      </>
    ),
    source: "love_endure_card",
  },
  "잘 맞는 일과 피하면 좋은 환경": {
    decoyItems: KO_CAREER_FIT_DECOY_ITEMS,
    cardCopy: (
      <>
        여기서부터는 <span className="inline-block">나에게 잘 맞는 일과</span>{" "}
        <span className="inline-block">피하면 좋은 환경이 담겨 있어요.</span>
      </>
    ),
    source: "career_fit_card",
  },
  // 見出しは src/i18n/ko/me.ts の KO_CAREER_RELATIONS_HEADING と一致させる。
  "직장에서의 인간관계": {
    decoyItems: KO_CAREER_RELATIONS_DECOY_ITEMS,
    cardCopy: (
      <>
        여기서부터는 <span className="inline-block">직장에서 관계를 만들어 가는 법이 담겨 있어요.</span>
      </>
    ),
    source: "career_relations_card",
  },
};

interface DeepDiveSectionsProps {
  /** サーバ (resolveDeepDiveSections) で解決済みのカテゴリ。未解放は body=null。 */
  sections: ResolvedDeepDiveSection[];
  /** カテゴリ別の挿絵 (シーン別イラスト)。null/未指定なら非表示 (親が fs 走査して渡す)。 */
  sceneImages?: Partial<Record<DeepDiveTabKey, string | null>>;
  /** 先頭カテゴリの章番号バッジ。以降のカテゴリは +1 ずつ振る (②恋愛傾向 ③キャリア傾向)。 */
  number?: string;
  className?: string;
  loveFooter?: ReactNode;
  /** true でロック要素 (未解放カテゴリのパネル / 恋愛の locked ブロック) を丸ごと出さない。
      /share の獲得モード用 (課金コンテンツは「無いもの」として扱う。2026-07-26)。 */
  hideLocked?: boolean;
  locale?: AppResultLocale;
  /** 渡すと、章の先頭に読み進みの目印を置く (未課金の本人の結果ページだけ。ResultReadMarker)。 */
  readProgress?: { ownerToken: string | null };
  /** 鍵のカードの見せ方（lib/lock-cta-style.ts）。未指定は本番と同じ lock。 */
  lockStyle?: LockCtaStyle;
}

export function DeepDiveSections({
  sections,
  sceneImages,
  number = "4",
  className = "",
  loveFooter,
  hideLocked = false,
  locale = "ja",
  readProgress,
  lockStyle = "lock",
}: DeepDiveSectionsProps) {
  if (sections.length === 0) return null;

  // 解放済み (本文あり) と 未解放 (ロック) に振り分け。
  const unlocked = sections.filter((s) => !s.locked && s.body !== null);
  const locked = sections.filter((s) => s.locked || s.body === null);
  const lockedLabels = locked.map((s) => s.tab).join("・");

  const baseNumber = parseInt(number, 10);
  const lockedBlockConfig =
    locale === "en"
      ? EN_LOCKED_BLOCK_CONFIG
      : locale === "id"
        ? ID_LOCKED_BLOCK_CONFIG
      : locale === "ko"
        ? KO_LOCKED_BLOCK_CONFIG
        : LOCKED_BLOCK_CONFIG;
  const fallbackLockedHeading =
    locale === "en"
      ? "A manual for someone who falls for you"
      : locale === "id"
        ? "Panduan bagi orang yang menyukai Anda"
      : locale === "ko"
        ? "나를 좋아하게 된 사람이 읽는 사용설명서"
        : "あなたを好きになった人が読むトリセツ";

  return (
    <section className={`mb-8 ${className}`.trim()}>
      {/* ===== 各カテゴリ = 独立した章 (②恋愛傾向 ③キャリア傾向 / 2026-07-22 指示の章順) =====
          「あなたの深掘り」の親見出しは廃止し、カテゴリ名を章 h2 (丸囲み数字) に昇格。 */}
      {unlocked.map((sec, si) => (
        <div key={sec.key} className={si > 0 ? "mb-12 mt-16" : "mb-12"}>
          {readProgress && isResultReadChapter(sec.key) && (
            <ResultReadMarker chapter={sec.key} ownerToken={readProgress.ownerToken} />
          )}
          {/* 章見出し: ①⑤と同じ 16P 風 (丸囲み数字 + 大きめタイトル) */}
          <div className="mb-4 flex items-center gap-3">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border-[3px] border-[#2E2E5C] text-lg font-black text-[#2E2E5C]"
            >
              {baseNumber + si}
            </span>
            <h2 className="text-[30px] font-bold leading-tight text-[#2E2E5C] md:text-[36px]">
              {sec.tab}
            </h2>
          </div>
          {/* スコア由来の一文 (パーソナライズ・無料メタ) */}
          <p className="mb-4 text-[#2E2E5C]/70 text-sm">{sec.note}</p>
          {/* 挿絵 (カテゴリ対応のシーン別イラスト) */}
          {sceneImages?.[sec.key] && (
            <SmoothImage
              src={sceneImages[sec.key]!}
              alt=""
              width={960}
              height={640}
              sizes={
                sec.key === "love" || sec.key === "career"
                  ? "(min-width: 824px) 760px, (min-width: 768px) calc(100vw - 64px), (min-width: 592px) 560px, calc(100vw - 32px)"
                  : undefined
              }
              className="mx-auto mb-6 h-auto w-full max-w-[560px] md:max-w-[760px]"
            />
          )}
          {sec.blocks && sec.blocks.length > 0 ? (
            /* 見出し付きブロック (恋愛): 小見出し + 段落。
               payoff ブロック (locked) は本文を伏せ、ぼかし + 解除カードにする。 */
            <>
              {sec.blocks
                .filter((b) => !(hideLocked && b.locked))
                .map((b, bi) => (
                <div key={bi} className={bi > 0 ? "mt-8" : ""}>
                  <h4 className="mb-2.5 text-[18px] md:text-[20px] font-black text-[#2E2E5C]">
                    {b.heading}
                  </h4>
                  {b.locked ? (
                    <LockedBlock
                      {...(lockedBlockConfig[b.heading] ??
                        lockedBlockConfig[fallbackLockedHeading])}
                      locale={locale}
                      lockStyle={lockStyle}
                    />
                  ) : (
                    <>
                      {b.body &&
                        b.body.split("\n\n").map((para, i) => (
                          <p
                            key={i}
                            className="body-gothic text-[#1A1A1A] font-normal text-[17px] leading-[1.4] mb-4 last:mb-0"
                          >
                            {para}
                          </p>
                        ))}
                      {/* 項目つき本文。ロック中の見本 (LockedBlock のデコイ) と同じ並びで出す。 */}
                      {b.items && b.items.length > 0 && (
                        <ResultItemGrid
                          items={b.items}
                          className={b.body ? "mt-5" : ""}
                        />
                      )}
                      {/* 項目のあとの締めの段落 (従来の文と項目を両方出すとき)。 */}
                      {b.after && (
                        <p className="body-gothic mt-6 text-[17px] font-normal leading-[1.4] text-[#1A1A1A]">
                          {b.after}
                        </p>
                      )}
                    </>
                  )}
                </div>
              ))}
            </>
          ) : (
            sec.body!.split("\n\n").map((para, i) => (
              <p
                key={i}
                className="body-gothic text-[#1A1A1A] font-normal text-[17px] leading-[1.4] mb-4 last:mb-0"
              >
                {para}
              </p>
            ))
          )}
          {sec.key === "love" && loveFooter && (
            <div className="mt-10">{loveFooter}</div>
          )}
        </div>
      ))}

      {/* ===== 未解放カテゴリ: 関係別の見られ方 と同じ体裁のロック =====
          色付きの鍵円を横並び + 中央に解除カード。課金導線は最下部カードへ。 */}
      {locked.length > 0 && !hideLocked && (
        <div className="rounded-2xl border border-[#ECEDF6] bg-white px-4 py-8 shadow-[0_6px_20px_rgba(46,46,92,0.09)] md:px-10 md:py-10">
          {/* 鍵付きの円 (キャリア/成長/相性) */}
          <div className="mb-8 grid grid-cols-3 gap-x-2 gap-y-6">
            {locked.map((sec) => (
              <div
                key={sec.key}
                className="flex flex-col items-center gap-2.5"
              >
                <span
                  className="flex aspect-square w-full max-w-[104px] items-center justify-center rounded-full border-4 bg-white text-[#B9BCCF]"
                  style={{ borderColor: LOCK_COLORS[sec.key] ?? "#8A8AA3" }}
                >
                  <LockGlyph size={30} />
                </span>
                <span className="text-[13px] font-black text-[#2E2E5C]">
                  {sec.tab}
                </span>
              </div>
            ))}
          </div>

          {/* 解除カード (上辺アクセント線 + 鍵バッジ) */}
          <div className="result-themed-lock-card relative mx-auto max-w-[480px] rounded-xl border border-[#E3E6F5] border-t-[3px] border-t-[#5B5BEF] px-5 pb-6 pt-7 text-center md:max-w-[640px]">
            <span className="result-themed-lock-badge absolute -top-4 left-1/2 flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full bg-[#5B5BEF] text-white">
              <LockGlyph size={14} />
            </span>
            <p className="mb-1.5 text-[19px] font-black text-[#2E2E5C]">
              {locale === "id" ? "Buka hasil mendalam lainnya" : locale === "ko" ? "다른 심층 결과도 해제" : "他の深掘りも解除"}
            </p>
            <p className="mb-4 text-[13px] font-bold leading-relaxed text-[#2E2E5C]/65">
              {locale === "id" ? (
                <>Baca semua pembahasan mendalam tentang {lockedLabels} di Edisi Lengkap.</>
              ) : locale === "ko" ? (
                <>완전판에서 {lockedLabels}의 자세한 내용을 모두 읽을 수 있어요.</>
              ) : (
                <>
                  自己分析レポートで、{lockedLabels}のくわしい深掘りが
                  <br className="md:hidden" />
                  ぜんぶ読めるようになります。
                </>
              )}
            </p>
            {/* 挙動は他の解除カードと同一 (最下部の課金カードへスムーススクロール+パルス) */}
            <PaywallScrollButton
              source="deepdive_card"
              className="result-themed-cta flex w-full items-center justify-center rounded-full bg-[#5B5BEF] px-6 py-3 text-[13px] font-black text-white shadow-[0_4px_0_#3d3dc4] transition-all hover:translate-y-0.5 hover:shadow-[0_2px_0_#3d3dc4]"
            >
              {locale === "id" ? "Lihat sekarang" : locale === "ko" ? "지금 확인하기" : "今すぐアクセス"}
            </PaywallScrollButton>
          </div>
        </div>
      )}
    </section>
  );
}
