// /about (日本語) のページ。2026-12-12 作り直し。
//
// ねらい: 初めて来た人が「どうやって測っているか・何が土台か・誰がやっているか」を
// この1ページで確かめられるようにする。点数の出し方と、分からないことも書く。
//
// 見た目の決まり:
//   - 部品は今のサイトのものを使う (ヘッダー・フッター・診断ページの手順の絵と表・FAQ)。
//   - 絵は今あるフェルトの絵 (記事の挿絵・手順の小物・32タイプ) だけを使う。
//   - 見出しは「事実を言い切る1文」。番号つきの箱・四角い点・同じ中身の図と箇条書きの重複は使わない。
//   - 文は です・ます。数字はコードと同じもの (50問・逆向き20問・友達30問・7段階)。
//     問いや段階の文言を変えたら、ここも直す (src/lib/questions.ts / friend-questions-v2.ts / LikertScale.tsx)。
// en / id は AboutPageContent のまま。
//
// 区切り方は 16Personalities の記事を参考にした (構成と余白だけ。文言や絵は借りない):
//   淡い帯の冒頭 → 要点の箱 → 見出しと余白で区切る本文 → 左に線のある注記の箱。

import Link from "next/link";
import Image, { type StaticImageData } from "next/image";
import FAQAccordion from "@/components/FAQAccordion";
import { AboutViewTracker } from "@/components/about/AboutViewTracker";
import TopFooter from "@/components/top/TopFooter";
import TopHeader from "@/components/top/TopHeader";
import { faqItems } from "@/lib/faq-data";
import { phraseWrapJa } from "@/lib/ja-phrase";
import heroScene from "../../../public/article-scenes/johari-no-mado-2.webp";
import methodScene from "../../../public/article-scenes/bigfive-measurement.webp";
import stepAnswer from "../../../public/mascot/diagnosis-step-1.webp";
import stepRead from "../../../public/mascot/diagnosis-step-2.webp";
import stepAsk from "../../../public/mascot/diagnosis-step-3.webp";

const FONT_STACK =
  "var(--font-noto-sans), 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', Meiryo, sans-serif";
const NAVY = "#2E2E5C";
const BODY = "#4F4F6E";
const WEAK = "#7A7A96";
const ACCENT = "#5B5BEF";
const RULE = "#E6E4F1";
const PALT = '"palt"';
// 診断ページの冒頭と同じ、淡い紫の帯。
const BAND = "linear-gradient(180deg, #F6F4FD 0%, #EFECFA 100%)";
// 診断ページの手順の表と同じ影 (近い影と遠い影を重ねて、紙が少し浮いて見える)。
const CARD_SHADOW_SP =
  "shadow-[0_1px_1px_rgba(46,46,92,0.03),0_6px_14px_-6px_rgba(46,46,92,0.10),0_22px_40px_-22px_rgba(46,46,92,0.22)]";
const CARD_SHADOW_PC =
  "md:shadow-[0_1px_1px_rgba(46,46,92,0.03),0_8px_18px_-8px_rgba(46,46,92,0.10),0_28px_52px_-26px_rgba(46,46,92,0.24)]";

// 節と節の区切りは、帯や線ではなく見出しと余白でつける (16Personalities の記事の区切り方を参考)。
const SECTION_GAP = "mt-14 md:mt-20";

// このページの要点。太字の1文で言い切り、続けて中身を1文で足す。
const SUMMARY: { lead: string; rest: string }[] = [
  {
    lead: "自分の答えと友達の答えを、並べて読む性格診断です。",
    rest: "自分で50問、友達が30問に答え、同じ10の小項目で比べます。",
  },
  {
    lead: "点数の出し方は、このページにぜんぶ書いています。",
    rest: "問いの形、7段階の答え方、逆向きに数える20問まで載せています。",
  },
  {
    lead: "土台は Big Five の研究です。",
    rest: "もとにした論文4本の出典も載せています。",
  },
  {
    lead: "この診断で分からないことも書いています。",
    rest: "たとえば、真ん中に近い因子はタイプが入れ替わりやすいことです。",
  },
  {
    lead: "友達の答えは、あなたにしか見えません。",
    rest: "知らない人とつながる機能も、画面に出る広告もありません。",
  },
];

const STEPS: { art: StaticImageData; title: string; body: string }[] = [
  {
    art: stepAnswer,
    title: "自分で答える",
    body: "50問、3分ほどです。答え終わると、32タイプのどれに当たるかが分かります。",
  },
  {
    art: stepAsk,
    title: "友達に頼む",
    body: "リンクを送るだけです。友達は「〇〇さんは、グループでも積極的に意見を言うほうだ」のような30問に、5分ほどで答えてくれます。",
  },
  {
    art: stepRead,
    title: "並べて読む",
    body: "自分の点数と友達の点数を、同じ10の小項目で並べます。ずれているところが、自分の知らないワタシです。",
  },
];

// 因子と小項目 (src/lib/types.ts の FacetId と同じ並び)。
const FACETS: [string, string][] = [
  ["外向性", "主張力・温かさ"],
  ["協調性", "協力性・共感性"],
  ["開放性", "冒険性・想像力"],
  ["誠実性", "達成欲求・秩序性"],
  ["神経症傾向", "感情の動きやすさ・不安"],
];

const METHOD: { term: string; body: React.ReactNode }[] = [
  {
    term: "10の小項目",
    body: (
      <>
        5つの因子を、2つずつの小項目に分けています。1つの小項目を5問で聞きます。
        <span
          className="mt-4 block overflow-hidden rounded-[6px] border"
          style={{ borderColor: RULE }}
        >
          {FACETS.map(([factor, facets], index) => (
            <span
              key={factor}
              className={`grid grid-cols-[96px_1fr] gap-3 px-4 py-2.5 text-[15px] leading-[1.7] md:grid-cols-[120px_1fr] md:text-[16px] ${index > 0 ? "border-t" : ""}`}
              style={{
                borderColor: RULE,
                background: index % 2 ? "#FAFAFC" : "#FFFFFF",
              }}
            >
              <span className="font-bold" style={{ color: NAVY }}>
                {factor}
              </span>
              <span>{facets}</span>
            </span>
          ))}
        </span>
      </>
    ),
  },
  {
    term: "問いの形",
    body: (
      <>
        「自分は社交的だ」のような聞き方はしません。たとえば
        <q className="mx-0.5 font-bold" style={{ color: NAVY }}>
          みんなで「どこ行く？」となったら、自分から候補を出す。
        </q>
        のように、ふだんの場面での行動を聞きます。
      </>
    ),
  },
  {
    term: "答え方",
    body: "「強くそう思う」から「強くそう思わない」までの7段階です。",
  },
  {
    term: "逆向きの問い",
    body: (
      <>
        50問のうち20問は、「そう思う」と答えるほど点数が下がる向きで数えます。たとえば
        <q className="mx-0.5 font-bold" style={{ color: NAVY }}>
          言いたいことがあっても、空気を読んで飲み込むことが多い。
        </q>
        に「そう思う」と答えると、主張力の点数は下がります。何にでも「そう思う」と答えてしまう癖で、点数が片寄らないようにするためです。
      </>
    ),
  },
  {
    term: "32のタイプ",
    body: "5つの因子のそれぞれで、点数が真ん中より上か下かを見ます。2通りが5つなので32通りになり、1つずつに名前を付けています。",
  },
];

const UNKNOWNS = [
  "真ん中に近い因子は、1問の答えが変わるだけで、別のタイプになることがあります。",
  "1つの小項目は5問です。研究で使う長い質問紙より、点数が少し動きやすくなります。",
  "点数は、答えたときのあなたの見方です。行動を測ったものではありません。",
  "点数が高いほうが良い、低いほうが良い、という因子はありません。",
];

const STUDIES: { who: string; finding: string; citation: string }[] = [
  {
    who: "Goldberg（1990）",
    finding:
      "性格を表すたくさんの言葉を整理すると、5つの因子にまとまることを示しています。",
    citation:
      "Goldberg, L. R. (1990). An alternative “description of personality”: The Big-Five factor structure. Journal of Personality and Social Psychology, 59(6), 1216–1229.",
  },
  {
    who: "DeYoung ほか（2007）",
    finding:
      "5つの因子は、それぞれ2つの側面に分かれると報告しています。この診断も、各因子を2つの小項目で測っています。",
    citation:
      "DeYoung, C. G., Quilty, L. C., & Peterson, J. B. (2007). Between facets and domains: 10 aspects of the Big Five. Journal of Personality and Social Psychology, 93(5), 880–896.",
  },
  {
    who: "Vazire（2010）",
    finding:
      "自分と他人のどちらが正確に分かるかは、性格の面によって違います。人目につきにくい不安などは自分のほうが、知性や創造性などは他人のほうが正確でした。",
    citation:
      "Vazire, S. (2010). Who knows what about a person? The self–other knowledge asymmetry (SOKA) model. Journal of Personality and Social Psychology, 98(2), 281–300.",
  },
  {
    who: "Connelly・Ones（2010）",
    finding:
      "4万人を超えるデータをまとめ、親しい人による評価が、その人の行動をよく言い当てると報告しています。",
    citation:
      "Connelly, B. S., & Ones, D. S. (2010). An other perspective on personality: Meta-analytic integration of observers' accuracy and predictive validity. Psychological Bulletin, 136(6), 1092–1122.",
  },
];

// /types と同じ絵と称号。空・陸・海・未知から2タイプずつ。
const GALLERY = [
  { title: "空想家", src: "/characters/v3/penguin_N.webp" },
  { title: "ストラテジスト", src: "/characters/v3/hawk_R.webp" },
  { title: "演出家", src: "/characters/v3/fox_N.webp" },
  { title: "実務家", src: "/characters/v3/bear_R.webp" },
  { title: "寄添者", src: "/characters/v3/jellyfish_N.webp" },
  { title: "革命家", src: "/characters/v3/shark_R.webp" },
  { title: "審美者", src: "/characters/v3/angel_N.webp" },
  { title: "守護者", src: "/characters/v3/dragon_R.webp" },
];

const HANDLING: { term: string; body: React.ReactNode }[] = [
  {
    term: "友達の回答",
    body: "友達が入れた表示名とひとことは、あなたの結果にだけ表示されます。ほかの利用者には公開されません。",
  },
  {
    term: "つながり",
    body: "知らない人とつながる機能も、画面に出る広告もありません。診断を頼む相手は、あなたが選びます。",
  },
  {
    term: "答えの使い道",
    body: (
      <>
        あなたの結果を作るためと、個人が分からない形に集計してサービスを良くするために使います。くわしくは
        <Link
          href="/privacy"
          className="mx-0.5 font-bold underline underline-offset-4"
          style={{ color: ACCENT }}
        >
          プライバシーポリシー
        </Link>
        に書いています。
      </>
    ),
  },
];

const OPERATOR_LINKS: { label: string; href: string; external?: boolean }[] = [
  {
    label: "お問い合わせ",
    href: "mailto:support@watashi-torisetsu.com",
    external: true,
  },
  { label: "特定商取引法に基づく表記", href: "/legal/commerce" },
  { label: "プライバシーポリシー", href: "/privacy" },
  { label: "利用規約", href: "/terms" },
  { label: "運営会社", href: "https://sora-team.com", external: true },
];

function SectionHeading({ children, id }: { children: string; id?: string }) {
  return (
    <h2
      id={id}
      className="phrase-jp text-[clamp(23px,6.2vw,26px)] font-bold leading-[1.5] tracking-[0.01em] md:text-[32px] md:leading-[1.45]"
      style={{ color: NAVY, fontFeatureSettings: PALT }}
    >
      {phraseWrapJa(children)}
    </h2>
  );
}

function Lead({ children }: { children: string }) {
  return (
    <p
      className="mt-5 text-[16px] leading-[2] md:text-[17px]"
      style={{ color: BODY }}
    >
      {children}
    </p>
  );
}

// 小見出しと段落で並べる。区切りは線ではなく余白でつける。
function TermRows({
  rows,
}: {
  rows: { term: string; body: React.ReactNode }[];
}) {
  return (
    <div className="mt-8 space-y-7 md:mt-10 md:space-y-8">
      {rows.map((row) => (
        <div key={row.term}>
          <h3
            className="text-[18px] font-bold leading-[1.5] md:text-[20px]"
            style={{ color: NAVY, fontFeatureSettings: PALT }}
          >
            {row.term}
          </h3>
          <div
            className="mt-2 text-[16px] leading-[2] md:text-[17px]"
            style={{ color: BODY }}
          >
            {row.body}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function AboutPageJa() {
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };

  return (
    <div
      className="flex flex-1 flex-col bg-white [text-wrap:pretty]"
      style={{ fontFamily: FONT_STACK }}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <AboutViewTracker page="about" />
      <TopHeader locale="ja" />

      <main className="flex-1">
        {/* 冒頭: 淡い帯に、パンくず・ラベル・見出し・説明。下の端は少し傾けて切る。 */}
        <header
          className="px-5 pb-16 pt-6 md:px-8 md:pb-24 md:pt-8"
          style={{
            background: BAND,
            clipPath:
              "polygon(0 0, 100% 0, 100% 86%, 96% 93%, 62% 98%, 4% 95%, 0 88%)",
          }}
        >
          <div className="mx-auto max-w-[760px]">
            <nav aria-label="パンくずリスト" className="text-[13px]">
              <Link
                href="/"
                className="underline-offset-4 hover:underline"
                style={{ color: ACCENT }}
              >
                ホーム
              </Link>
              <span className="mx-2" style={{ color: WEAK }} aria-hidden="true">
                ›
              </span>
              <span style={{ color: BODY }}>サービスについて</span>
            </nav>
            <p
              className="mt-6 inline-block rounded-full px-3.5 py-1 text-[13px] font-bold"
              style={{ background: "#E4E1F5", color: NAVY }}
            >
              ワタシのトリセツについて
            </p>
            <h1
              className="mt-4 text-[clamp(30px,8.6vw,38px)] font-black leading-[1.35] tracking-[0.01em] md:text-[50px] md:leading-[1.3]"
              style={{ color: NAVY, fontFeatureSettings: PALT }}
            >
              <span className="inline-block">自分のことは、</span>
              <br />
              <span className="inline-block">自分が一番</span>
              <span className="inline-block">知らない。</span>
            </h1>
            <p
              className="mt-6 text-[16px] leading-[2] md:text-[17px]"
              style={{ color: BODY }}
            >
              ワタシのトリセツは、あなたが自分について答えた内容と、友達があなたについて答えた内容を、並べて読む性格診断です。
            </p>
          </div>
        </header>

        <div className="px-5 pb-20 md:px-8 md:pb-28">
          <div className="mx-auto max-w-[760px]">
            {/* このページの要点 */}
            <section
              aria-labelledby="about-summary"
              className="mt-8 rounded-[6px] px-5 py-6 md:mt-10 md:px-8 md:py-7"
              style={{ background: "#F5F5F8" }}
            >
              <h2
                id="about-summary"
                className="text-[15px] font-bold"
                style={{ color: NAVY }}
              >
                このページの要点
              </h2>
              <ul className="mt-4 space-y-3.5">
                {SUMMARY.map((item) => (
                  <li key={item.lead} className="flex gap-3">
                    <span
                      aria-hidden="true"
                      className="mt-[11px] h-[7px] w-[7px] shrink-0 rounded-full"
                      style={{ background: ACCENT }}
                    />
                    {/* 短い文なので、文節で折り返して行の長さをそろえる (行末に「す。」だけが落ちないように)。 */}
                    <p
                      className="phrase-jp text-[15.5px] leading-[1.9] md:text-[16px]"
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

            {/* なぜ作ったか */}
            <section className={SECTION_GAP}>
              <SectionHeading>
                自分には見えないところを、友達は見ています。
              </SectionHeading>
              <Lead>
                性格診断は、ふつう自分ひとりで答えます。どれだけ正直に答えても、映るのは自分が知っている自分です。
              </Lead>
              <p
                className="mt-5 text-[16px] leading-[2] md:text-[17px]"
                style={{ color: BODY }}
              >
                でも、話すときの口ぐせや、場の空気の変え方は、まわりの人のほうがよく見ています。心理学では、自分は知らないのにほかの人は知っている部分を、
                <Link
                  href="/articles/johari-no-mado"
                  className="mx-0.5 font-bold underline underline-offset-4"
                  style={{ color: ACCENT }}
                >
                  「盲点の窓」
                </Link>
                と呼びます。
              </p>
              <div className="mx-auto mt-8 max-w-[520px]">
                <Image
                  src={heroScene}
                  alt="フェルトの家の窓から顔を出すキツネと、それを外から見ているイヌ"
                  sizes="(min-width: 768px) 520px, calc(100vw - 40px)"
                  priority
                  className="h-auto w-full"
                />
              </div>
              <Lead>
                だから、この診断は自分の答えだけでは終わりません。友達が答えてくれるたびに、自分の答えとの違いが1つずつ見えてきます。重たい自己分析ではなく、友達と見せ合って笑えるくらいの軽さで作っています。
              </Lead>
            </section>

            {/* 使い方: 診断ページの手順と同じ絵と表 */}
            <section className={SECTION_GAP}>
              <SectionHeading>
                自分で50問、友達が30問。同じ10の小項目で比べます。
              </SectionHeading>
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
                        className="text-[17px] font-bold leading-[1.4] md:text-[19px]"
                        style={{ color: NAVY, fontFeatureSettings: PALT }}
                      >
                        {step.title}
                      </h3>
                      <p
                        className="mt-1.5 text-[15px] leading-[1.85] md:mt-2"
                        style={{ color: BODY }}
                      >
                        {step.body}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            {/* 点数の出し方 */}
            <section className={SECTION_GAP}>
              <SectionHeading>
                点数の出し方を、ぜんぶ書いておきます。
              </SectionHeading>
              <Lead>
                何をどう数えているかが分かれば、結果をどこまで信じるかを自分で決められます。
              </Lead>
              <TermRows rows={METHOD} />

              {/* 分からないこと: 左に線のある注記の箱 */}
              <aside
                className="mt-10 border-l-4 px-5 py-5 md:px-7 md:py-6"
                style={{ background: "#EEF0FB", borderColor: ACCENT }}
              >
                <p
                  className="text-[16px] leading-[2] md:text-[17px]"
                  style={{ color: BODY }}
                >
                  <strong className="font-bold" style={{ color: NAVY }}>
                    この診断で分からないこと：
                  </strong>
                  {UNKNOWNS.join("")}
                </p>
              </aside>
            </section>

            {/* 土台にしている研究 */}
            <section className={SECTION_GAP}>
              <SectionHeading>
                土台にしているのは、Big Five の研究です。
              </SectionHeading>
              <Lead>
                人の性格を、外向性や協調性など5つの因子の強さで表す考え方です。別々の研究者が別々の方法で調べても同じ5つになったことから、性格の研究の標準になっています。
              </Lead>
              <div className="mx-auto mt-8 max-w-[440px]">
                <Image
                  src={methodScene}
                  alt="フェルトのゾウとトラが、机で回答用紙に印を付けている"
                  sizes="(min-width: 768px) 440px, calc(100vw - 40px)"
                  className="h-auto w-full"
                />
              </div>
              <div className="mt-8 space-y-7">
                {STUDIES.map((study) => (
                  <div key={study.who}>
                    <h3
                      className="text-[18px] font-bold leading-[1.5] md:text-[20px]"
                      style={{ color: NAVY }}
                    >
                      {study.who}
                    </h3>
                    <p
                      className="mt-2 text-[16px] leading-[2] md:text-[17px]"
                      style={{ color: BODY }}
                    >
                      {study.finding}
                    </p>
                    <p
                      className="mt-2 break-words text-[13px] leading-[1.7]"
                      style={{ color: WEAK }}
                    >
                      {study.citation}
                    </p>
                  </div>
                ))}
              </div>
              <p
                className="mt-8 text-[16px] leading-[2] md:text-[17px]"
                style={{ color: BODY }}
              >
                研究の流れと限界は、記事
                <Link
                  href="/articles/ocean-shindan"
                  className="mx-0.5 font-bold underline underline-offset-4"
                  style={{ color: ACCENT }}
                >
                  ビッグファイブとは何か
                </Link>
                にくわしくまとめています。
              </p>
            </section>

            {/* 32タイプ */}
            <section className={SECTION_GAP}>
              <SectionHeading>結果は、32のタイプで表します。</SectionHeading>
              <Lead>
                空・陸・海・未知の4つのグループに、8タイプずつ。どのタイプにも、フェルトのキャラクターがいます。
              </Lead>
              {/* スマホは3列で6タイプ (4列だと「ストラテジスト」が2行に割れる)、PC は4列で8タイプ。 */}
              <ul className="mt-8 grid grid-cols-3 gap-x-3 gap-y-6 md:grid-cols-4 md:gap-x-5 md:gap-y-8">
                {GALLERY.map((type, index) => (
                  <li
                    key={type.title}
                    className={`flex-col items-center text-center ${index >= 6 ? "hidden md:flex" : "flex"}`}
                  >
                    <Image
                      src={type.src}
                      alt={`${type.title}のキャラクター`}
                      width={480}
                      height={480}
                      sizes="(min-width: 768px) 180px, 30vw"
                      className="h-auto w-full rounded-[14px] md:rounded-[16px]"
                    />
                    <span
                      className="mt-2 whitespace-nowrap text-[14px] font-bold leading-snug md:text-[16px]"
                      style={{ color: NAVY }}
                    >
                      {type.title}
                    </span>
                  </li>
                ))}
              </ul>
              <p
                className="mt-8 text-[16px] leading-[2] md:text-[17px]"
                style={{ color: BODY }}
              >
                ほかのタイプは
                <Link
                  href="/types"
                  className="mx-0.5 font-bold underline underline-offset-4"
                  style={{ color: ACCENT }}
                >
                  32タイプの一覧
                </Link>
                で見られます。
              </p>
            </section>

            {/* 答えの扱い */}
            <section className={SECTION_GAP}>
              <SectionHeading>
                友達の答えは、あなたにしか見えません。
              </SectionHeading>
              <TermRows rows={HANDLING} />
            </section>

            {/* よくある質問 */}
            <section className={SECTION_GAP}>
              <SectionHeading>よくある質問</SectionHeading>
              <div className="mt-8">
                <FAQAccordion items={faqItems} />
              </div>
            </section>

            {/* 運営 */}
            <section className={SECTION_GAP}>
              <SectionHeading>
                お問い合わせは、メールで受け付けています。
              </SectionHeading>
              <Lead>
                ワタシのトリセツは、ワタシのトリセツ運営事務局が運営しています。ご意見やご質問も、下のお問い合わせからどうぞ。
              </Lead>
              <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-3">
                {OPERATOR_LINKS.map((link) => (
                  <li key={link.label}>
                    {link.external ? (
                      <a
                        href={link.href}
                        target={
                          link.href.startsWith("http") ? "_blank" : undefined
                        }
                        rel={
                          link.href.startsWith("http")
                            ? "noopener noreferrer"
                            : undefined
                        }
                        className="text-[15px] font-bold underline underline-offset-4"
                        style={{ color: ACCENT }}
                      >
                        {link.label}
                      </a>
                    ) : (
                      <Link
                        href={link.href}
                        className="text-[15px] font-bold underline underline-offset-4"
                        style={{ color: ACCENT }}
                      >
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </section>

            {/* 締め: 要点の箱と同じ地色の箱 */}
            <section
              className="mt-16 rounded-[6px] px-5 py-10 text-center md:mt-24 md:py-12"
              style={{ background: "#F5F5F8" }}
            >
              <p
                className="text-[clamp(20px,5.6vw,22px)] font-bold leading-[1.5] md:text-[24px]"
                style={{ color: NAVY, fontFeatureSettings: PALT }}
              >
                50問、3分ほどです。
              </p>
              <Link
                href="/diagnosis"
                className="sora-cta mt-6 inline-block w-full max-w-[380px] rounded-full px-10 py-4 text-center text-[18px] font-bold transition-all duration-150 hover:translate-y-px active:translate-y-0.5 md:text-[19px]"
                style={{ boxShadow: "0 8px 20px rgba(91,91,239,0.30)" }}
              >
                無料で診断をはじめる →
              </Link>
            </section>
          </div>
        </div>
      </main>

      <TopFooter locale="ja" />
    </div>
  );
}
