// 友達が30問の評価を送信した直後に見る結果ページ。
// 旧ページの白地・大きな余白・ネイビーの見出しを基調に、
// 理解度 → 五つの性格傾向 → 自己診断CTA の順で案内する。

import Image from "next/image";
import { UNOPTIMIZED_IN_DEV } from "@/lib/image-delivery";
import TopFooter from "@/components/top/TopFooter";
import TopHeader from "@/components/top/TopHeader";
import { KO_ABOUT_FAQ } from "@/i18n/ko/about";
import type { AppResultLocale } from "@/i18n/result";
import { friendGuideFaqItems } from "@/lib/faq-data";
import { phraseWrapJa } from "@/lib/ja-phrase";
import { EN_HOME_FAQS } from "@/lib/locale-seo";
import { versionCharacterAssetPath } from "@/lib/character-image";
import type { BigFiveScores } from "@/lib/perception-analysis";
import { FriendGapSection } from "./FriendGapSection";
import { GuideDiagnoseButton } from "./GuideDiagnoseButton";
import { MeAttentionOnGuide } from "./MeAttentionOnGuide";
import { MeStickyHeader } from "./MeStickyHeader";

const COPY = {
  ja: {
    scoreTitleLead: "",
    scoreTitleTail: "の理解度",
    // 上部固定バーのボタンとそろえた問いかけ (2026-12-01 指示。旧「次は、あなたのことを知ってみよう。」)。
    ctaTitle: "あなたの性格タイプは？",
    ctaBody:
      "無料の性格診断テストを受けて、自分がどんな人間か、自らの態度や行動の理由について、「不思議なくらい正確な」説明を手に入れましょう。",
    cta: "無料で自分も診断する",
    fallbackName: "友達",
  },
  ko: {
    scoreTitleLead: "",
    scoreTitleTail: "의 이해도",
    ctaTitle: "이번에는 나에 대해 알아보세요.",
    ctaBody:
      "무료 성격 진단 테스트를 받고, 내가 어떤 사람인지, 내 태도와 행동의 이유를 ‘신기할 만큼 정확하게’ 설명해 주는 결과를 받아 보세요. 이미 테스트를 받았다면 로그인해서 언제든 결과를 다시 볼 수 있어요!",
    cta: "무료로 나도 진단하기",
    fallbackName: "친구",
  },
  en: {
    scoreTitleLead: "How closely your perspective matches ",
    scoreTitleTail: "",
    ctaTitle: "Next, discover your own personality.",
    ctaBody:
      "Take the free personality test to understand your traits, strengths, and the reasons behind your everyday patterns.",
    cta: "Take my free personality test",
    fallbackName: "your friend",
  },
  id: {
    scoreTitleLead: "Seberapa dekat pandanganmu dengan ",
    scoreTitleTail: "",
    ctaTitle: "Selanjutnya, kenali kepribadianmu sendiri.",
    ctaBody:
      "Ikuti tes kepribadian gratis untuk memahami sifat, kekuatan, dan alasan di balik pola perilakumu sehari-hari.",
    cta: "Ikuti tes kepribadianku gratis",
    fallbackName: "temanmu",
  },
} as const;

const ID_GUIDE_FAQS = [
  {
    question: "Apakah tes kepribadian ini gratis?",
    answer: "Ya. Kamu dapat menjawab semua pertanyaan dan melihat hasil dasar secara gratis.",
  },
  {
    question: "Berapa lama waktu yang dibutuhkan?",
    answer: "Biasanya sekitar lima menit. Pilih jawaban yang paling dekat dengan dirimu saat ini.",
  },
  {
    question: "Apakah hasilnya bisa berubah?",
    answer: "Bisa. Kepribadian memiliki pola yang cukup stabil, tetapi pengalaman dan lingkungan dapat memengaruhi jawabanmu.",
  },
  {
    question: "Bagaimana hasilnya dihitung?",
    answer: "Jawabanmu dirangkum ke dalam lima dimensi kepribadian, lalu dipetakan ke salah satu dari 32 tipe karakter.",
  },
  {
    question: "Apakah data saya aman?",
    answer: "Kami hanya menggunakan data yang diperlukan untuk menyimpan dan menampilkan hasil sesuai kebijakan privasi.",
  },
] as const;

const UNDERSTANDING_RESULTS = [
  {
    score: 0,
    image: "/result/understanding/understanding-0-transparent.webp",
  },
  {
    score: 8,
    image: "/result/understanding/understanding-8-transparent.webp",
  },
  {
    score: 16,
    image: "/result/understanding/understanding-16-transparent.webp",
  },
  {
    score: 24,
    image: "/result/understanding/understanding-24-transparent.webp",
  },
  {
    score: 32,
    image: "/result/understanding/understanding-32-transparent.webp",
  },
  {
    score: 41,
    image: "/result/understanding/understanding-41-transparent.webp",
  },
  {
    score: 48,
    image: "/result/understanding/understanding-48-transparent.webp",
  },
  {
    score: 54,
    image: "/result/understanding/understanding-54-transparent.webp",
  },
  {
    score: 60,
    image: "/result/understanding/understanding-60-transparent.webp",
  },
  {
    score: 65,
    image: "/result/understanding/understanding-65-transparent.webp",
  },
  {
    score: 73,
    image: "/result/understanding/understanding-73-transparent.webp",
  },
  {
    score: 82,
    image: "/result/understanding/understanding-82-transparent.webp",
  },
  {
    score: 89,
    image: "/result/understanding/understanding-89-transparent.webp",
  },
  {
    score: 96,
    image: "/result/understanding/understanding-96-transparent.webp",
  },
  {
    score: 98,
    image: "/result/understanding/understanding-98-transparent.webp",
  },
  {
    score: 99,
    image: "/result/understanding/understanding-99-transparent.webp",
  },
  {
    score: 100,
    image: "/result/understanding/understanding-100-gold-transparent.webp",
  },
] as const;

function getUnderstandingResult(score: number) {
  return UNDERSTANDING_RESULTS.reduce((nearest, candidate) =>
    Math.abs(candidate.score - score) < Math.abs(nearest.score - score)
      ? candidate
      : nearest,
  );
}

// 日本語の本文の折り返し: 文節ごとに改行候補を入れ、「」の中だけは切らない。
// 見出しのような balance (行の長さをそろえる) は使わず、詰めて流す
// (balance だと短い行が続き、「不思議な / くらい正確な」のように括弧の中で切れた)。
function wrapBodyJa(text: string): string {
  return phraseWrapJa(text, { clauseKeepMax: 0 }).replace(/「[^」]*」/g, (quoted) =>
    quoted.replace(/\u200B/g, ""),
  );
}

/** 回答を送り終えた画面の下の「自分も診断」カード。 */
export function FriendSelfDiagnosisCard({
  title,
  body,
  cta,
  phraseWrap = false,
  diagnoseHref = "/diagnosis",
  trackSource,
  inviteCode,
}: {
  title: string;
  body: string;
  /** 日本語: 見出し・本文を文節で折り返す (語の途中で改行しない)。 */
  phraseWrap?: boolean;
  cta: string;
  diagnoseHref?: string;
  trackSource?: string;
  inviteCode?: string;
}) {
  return (
    <section className="mx-auto max-w-[980px] pt-14 md:pt-16">
      <div className="relative rounded-[20px] bg-[#5AA5BD] px-6 pb-9 pt-20 text-left shadow-[0_18px_50px_rgba(46,46,92,0.12)] md:rounded-[22px] md:px-12 md:pb-12 md:pt-24">
        <div className="pointer-events-none absolute left-1/2 top-0 h-[150px] w-[178px] -translate-x-1/2 -translate-y-[58%] md:h-[178px] md:w-[210px]">
          <span className="absolute inset-x-0 bottom-0 h-[92px] bg-[#386F82] [clip-path:polygon(7%_18%,40%_0,91%_18%,100%_62%,63%_100%,17%_82%,0_38%)] md:h-[108px]" />
          <span className="absolute bottom-[19px] right-[10px] h-[58px] w-[72px] bg-[#2D829B] [clip-path:polygon(18%_0,100%_25%,82%_100%,0_72%)] md:bottom-[22px] md:right-[12px] md:h-[68px] md:w-[84px]" />
          <Image
            src={versionCharacterAssetPath(
              "/characters/face/angel_N.webp",
            )}
            alt=""
            width={512}
            height={512}
            sizes="(max-width: 767px) 120px, 144px"
            className="absolute bottom-[8px] left-1/2 h-auto w-[120px] -translate-x-1/2 drop-shadow-[0_8px_12px_rgba(46,46,92,0.16)] [mask-image:linear-gradient(to_bottom,#000_0%,#000_82%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_bottom,#000_0%,#000_82%,transparent_100%)] md:bottom-[10px] md:w-[144px]"
          />
        </div>

        <div className="relative z-10 max-w-[650px]">
          <h2
            className={`text-[24px] font-black leading-[1.5] text-white md:text-[32px] ${phraseWrap ? "phrase-jp" : ""}`}
          >
            {phraseWrap ? phraseWrapJa(title, { clauseKeepMax: 10 }) : title}
          </h2>
          <p
            className={`mt-3 max-w-[600px] text-[14px] font-bold leading-[1.85] text-white/90 md:text-[16px] ${phraseWrap ? "[overflow-wrap:anywhere] [word-break:keep-all]" : ""}`}
          >
            {phraseWrap ? wrapBodyJa(body) : body}
          </p>
          <div className="mt-7 max-w-[340px]">
            <GuideDiagnoseButton
              href={diagnoseHref}
              trackSource={trackSource}
              inviteCode={inviteCode}
            >
              {cta}
            </GuideDiagnoseButton>
          </div>
        </div>
      </div>
    </section>

  );
}

export function FriendIndividualGuide({
  understandingScore = 82,
  diagnoseHref = "/diagnosis",
  diagnoseTrackSource,
  inviteCode,
  targetName,
  selfScores,
  perceivedScores,
  locale = "ja",
}: {
  understandingScore?: number;
  diagnoseHref?: string;
  diagnoseTrackSource?: string;
  inviteCode?: string;
  targetName?: string;
  selfScores?: BigFiveScores;
  perceivedScores?: BigFiveScores;
  locale?: AppResultLocale;
}) {
  const isKorean = locale === "ko";
  const isEnglish = locale === "en";
  const isIndonesian = locale === "id";
  const copy = COPY[locale];
  const score = Math.max(0, Math.min(100, Math.round(understandingScore)));
  const understandingResult = getUnderstandingResult(score);
  const normalizedTargetName = (targetName ?? "").trim();
  const targetLabel = normalizedTargetName
    ? isEnglish || isIndonesian
      ? normalizedTargetName
      : isKorean
        ? `${normalizedTargetName}님`
        : `${normalizedTargetName}さん`
    : copy.fallbackName;
  const qnaItems = isIndonesian
    ? ID_GUIDE_FAQS
    : isEnglish
      ? EN_HOME_FAQS.filter((_, index) => index !== 2).slice(0, 5)
    : isKorean
      ? KO_ABOUT_FAQ.filter(
          (_, index) =>
            index === 0 || index === 3 || index === 4 || index === 5 || index === 6,
        )
      : // 日本語は、回答し終えた友達向けの専用の質問を出す (/about の質問とは別)。
        friendGuideFaqItems;
  return (
    <>
      <MeAttentionOnGuide inviteCode={inviteCode} />
      <MeStickyHeader
        showUnlockCta={false}
        diagnosisCta
        fullWidthBar
        diagnosisCtaHref={diagnoseHref}
        diagnosisCtaLabel={
          isEnglish
            ? "Take my personality test"
            : isIndonesian
              ? "Ikuti tes kepribadianku"
            : isKorean
              ? "내 성격도 진단하기"
              : // 答え終えた友達が「次は自分」と思える問いかけにする (2026-12-01 指示。旧「自己診断をする」)。
                "あなたの性格タイプは？"
        }
        diagnosisCtaTrackSource={
          diagnoseTrackSource ? "sticky_bar" : undefined
        }
        inviteCode={inviteCode}
        locale={locale}
      >
        <TopHeader locale={locale} />
      </MeStickyHeader>

      <main className="overflow-x-clip bg-white px-4 pb-10 md:px-8 md:pb-12">
        <section
          className="relative left-1/2 w-screen -translate-x-1/2 text-white"
          style={{
            background: "linear-gradient(105deg, #FAD3E3 0%, #F8C9DC 100%)",
          }}
        >
          <div className="mx-auto grid max-w-[1180px] items-center gap-2 px-4 py-6 text-center md:gap-4 md:px-8 md:py-8 lg:min-h-[410px] lg:grid-cols-[minmax(450px,0.9fr)_minmax(520px,1.1fr)] lg:gap-0 lg:px-10 lg:text-left">
            <div className="relative z-10">
              <h1 className="break-words text-[22px] font-black leading-[1.4] tracking-[-0.025em] sm:text-[26px] md:text-[40px] lg:text-[48px]">
                {copy.scoreTitleLead}
                {targetLabel}
                {copy.scoreTitleTail}
              </h1>
            </div>

            <Image
              src={understandingResult.image}
              alt={`${understandingResult.score}%`}
              width={1448}
              height={1086}
              loading="eager"
              unoptimized={UNOPTIMIZED_IN_DEV}
              sizes="(max-width: 767px) calc(100vw - 32px), (max-width: 1023px) 600px, 700px"
              className="mx-auto h-auto w-full max-w-[580px] lg:ml-auto lg:max-w-[600px]"
            />
          </div>
        </section>

        {selfScores && perceivedScores ? (
          <FriendGapSection
            selfScores={selfScores}
            perceivedScores={perceivedScores}
            targetLabel={targetLabel}
            locale={locale}
          />
        ) : null}

        <FriendSelfDiagnosisCard
          title={copy.ctaTitle}
          body={copy.ctaBody}
          cta={copy.cta}
          phraseWrap={locale === "ja"}
          diagnoseHref={diagnoseHref}
          trackSource={diagnoseTrackSource}
          inviteCode={inviteCode}
        />

        <section className="mx-auto max-w-[1180px] pt-16 md:pt-24">
          <div className="grid gap-6 md:grid-cols-[minmax(220px,0.55fr)_minmax(0,1.45fr)] md:gap-12 lg:gap-20">
            <h2 className="text-[27px] font-black leading-tight text-[#2E2E5C] md:text-[36px]">
              {isEnglish
                ? "Frequently asked questions"
                : isIndonesian
                  ? "Pertanyaan yang sering diajukan"
                : isKorean
                  ? "자주 묻는 질문"
                  : "よくある質問"}
            </h2>
            <div className="border-t border-[#E5E7EF]">
              {qnaItems.map((item) => (
                <details
                  key={item.question}
                  className="group border-b border-[#E5E7EF]"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-5 py-5 text-[15px] font-black leading-relaxed text-[#333747] md:py-6 md:text-[17px] [&::-webkit-details-marker]:hidden">
                    {item.question}
                    <span
                      aria-hidden="true"
                      className="shrink-0 text-[25px] font-normal leading-none text-[#5AA5BD] transition-transform duration-200 group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <p className="pb-6 pr-10 text-[14px] leading-[1.9] text-[#55596A] md:text-[15px]">
                    {item.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

      </main>

      <TopFooter locale={locale} />
    </>
  );
}
