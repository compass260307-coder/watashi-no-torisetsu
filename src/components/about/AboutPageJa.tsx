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

const METHOD: { term: string; body: React.ReactNode }[] = [
  {
    term: "10の小項目",
    body: "5つの因子を2つずつに分けています。外向性は主張力と温かさ、協調性は協力性と共感性、開放性は冒険性と想像力、誠実性は達成欲求と秩序性、神経症傾向は感情の動きやすさと不安です。1つの小項目を5問で聞きます。",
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
    body: "50問のうち20問は、「そう思う」と答えるほど点数が下がる向きで数えます。何にでも「そう思う」と答えてしまう癖で、点数が片寄らないようにするためです。",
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

// 用語と説明を細い線で区切って並べる。PC は用語を左の列に置く。
function TermRows({
  rows,
}: {
  rows: { term: string; body: React.ReactNode }[];
}) {
  return (
    <dl className="mt-8 border-t md:mt-10" style={{ borderColor: RULE }}>
      {rows.map((row) => (
        <div
          key={row.term}
          className="grid gap-1.5 border-b py-5 md:grid-cols-[148px_1fr] md:gap-8 md:py-6"
          style={{ borderColor: RULE }}
        >
          <dt
            className="text-[14px] font-bold tracking-[0.04em] md:pt-[3px] md:text-[15px]"
            style={{ color: ACCENT }}
          >
            {row.term}
          </dt>
          <dd
            className="text-[15.5px] leading-[1.95] md:text-[16px]"
            style={{ color: BODY }}
          >
            {row.body}
          </dd>
        </div>
      ))}
    </dl>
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
      className="flex flex-1 flex-col bg-white"
      style={{ fontFamily: FONT_STACK }}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <AboutViewTracker page="about" />
      <TopHeader locale="ja" />

      <main className="flex-1">
        {/* 冒頭: 見出しと、「外から見える自分」の絵 */}
        {/* 絵の地が白なので、冒頭は白地のまま (淡い帯に置くと絵の四角が浮く)。 */}
        <section className="px-5 pb-8 pt-10 md:px-8 md:pb-16 md:pt-20">
          <div className="mx-auto grid max-w-[1080px] items-center gap-10 md:grid-cols-[1fr_minmax(0,500px)] md:gap-12">
            <div>
              <p
                className="text-[14px] font-bold tracking-[0.08em]"
                style={{ color: ACCENT }}
              >
                ワタシのトリセツについて
              </p>
              <h1
                className="mt-4 text-[clamp(30px,8.6vw,38px)] font-black leading-[1.35] tracking-[0.01em] md:text-[54px] md:leading-[1.3]"
                style={{ color: NAVY, fontFeatureSettings: PALT }}
              >
                <span className="inline-block">自分のことは、</span>
                <br />
                <span className="inline-block">自分が一番</span>
                <span className="inline-block">知らない。</span>
              </h1>
              <p
                className="mt-6 max-w-[520px] text-[16px] leading-[2] md:mt-8 md:text-[17px]"
                style={{ color: BODY }}
              >
                ワタシのトリセツは、あなたが自分について答えた内容と、友達があなたについて答えた内容を、並べて読む性格診断です。
              </p>
            </div>
            <div className="mx-auto w-full max-w-[460px] md:max-w-none">
              <Image
                src={heroScene}
                alt="フェルトの家の窓から顔を出すキツネと、それを外から見ているイヌ"
                sizes="(min-width: 768px) 500px, calc(100vw - 40px)"
                priority
                className="h-auto w-full"
              />
            </div>
          </div>
        </section>

        {/* なぜ作ったか */}
        <section className="px-5 pb-16 md:px-8 md:pb-24">
          <div
            className="mx-auto max-w-[680px] border-t pt-14 md:max-w-[1080px] md:pt-20"
            style={{ borderColor: RULE }}
          >
            <div className="max-w-[680px]">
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
              <Lead>
                だから、この診断は自分の答えだけでは終わりません。友達が答えてくれるたびに、自分の答えとの違いが1つずつ見えてきます。重たい自己分析ではなく、友達と見せ合って笑えるくらいの軽さで作っています。
              </Lead>
            </div>
          </div>
        </section>

        {/* 使い方: 診断ページの手順と同じ絵と表 */}
        <section
          className="px-5 py-16 md:px-8 md:py-24"
          style={{ background: BAND }}
        >
          <div className="mx-auto max-w-[1080px]">
            <div className="max-w-[680px]">
              <SectionHeading>
                自分で50問、友達が30問。同じ10の小項目で比べます。
              </SectionHeading>
            </div>
            <ol
              className={`mt-10 rounded-[20px] border bg-white md:grid md:grid-cols-3 md:gap-6 md:rounded-none md:border-0 md:bg-transparent ${CARD_SHADOW_SP} md:shadow-none`}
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
                  <div className="flex h-[64px] w-[64px] shrink-0 items-center justify-center rounded-[14px] bg-[linear-gradient(160deg,#F7F5FE_0%,#E9E6F9_100%)] md:h-[184px] md:w-full md:rounded-[16px]">
                    <Image
                      src={step.art}
                      alt=""
                      width={480}
                      height={480}
                      sizes="(min-width: 768px) 150px, 56px"
                      className="h-[56px] w-[56px] object-contain md:h-[150px] md:w-[150px]"
                    />
                  </div>
                  <div className="min-w-0 md:px-4 md:pb-5 md:pt-5">
                    <h3
                      className="text-[17px] font-bold leading-[1.4] md:text-[22px]"
                      style={{ color: NAVY, fontFeatureSettings: PALT }}
                    >
                      {step.title}
                    </h3>
                    <p
                      className="mt-1.5 text-[15px] leading-[1.85] md:mt-2.5 md:text-[15.5px]"
                      style={{ color: BODY }}
                    >
                      {step.body}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 点数の出し方と、分からないこと */}
        <section className="px-5 py-16 md:px-8 md:py-24">
          <div className="mx-auto grid max-w-[1080px] gap-12 md:grid-cols-[minmax(0,680px)_1fr] md:gap-14">
            <div>
              <SectionHeading>
                点数の出し方を、ぜんぶ書いておきます。
              </SectionHeading>
              <Lead>
                何をどう数えているかが分かれば、結果をどこまで信じるかを自分で決められます。
              </Lead>
              <TermRows rows={METHOD} />

              <h3
                className="mt-12 text-[19px] font-bold leading-[1.5] md:text-[21px]"
                style={{ color: NAVY, fontFeatureSettings: PALT }}
              >
                この診断で分からないこと
              </h3>
              <ul className="mt-5 border-t" style={{ borderColor: RULE }}>
                {UNKNOWNS.map((text) => (
                  <li
                    key={text}
                    className="border-b py-4 text-[15.5px] leading-[1.9] md:text-[16px]"
                    style={{ borderColor: RULE, color: BODY }}
                  >
                    {text}
                  </li>
                ))}
              </ul>
            </div>
            <div className="order-first mx-auto w-full max-w-[420px] md:order-none md:sticky md:top-28 md:max-w-none md:self-start md:pt-24">
              <Image
                src={methodScene}
                alt="フェルトのゾウとトラが、机で回答用紙に印を付けている"
                sizes="(min-width: 768px) 340px, calc(100vw - 40px)"
                className="h-auto w-full"
              />
            </div>
          </div>
        </section>

        {/* 土台にしている研究 (すぐ上の「分からないこと」の下線が区切りになるので、線は引かない) */}
        <section className="px-5 pb-16 md:px-8 md:pb-24">
          <div className="mx-auto max-w-[1080px]">
            <div className="max-w-[680px]">
              <SectionHeading>
                土台にしているのは、Big Five の研究です。
              </SectionHeading>
              <Lead>
                人の性格を、外向性や協調性など5つの因子の強さで表す考え方です。別々の研究者が別々の方法で調べても同じ5つになったことから、性格の研究の標準になっています。
              </Lead>
            </div>
            <ul
              className="mt-10 grid gap-x-12 border-t md:grid-cols-2"
              style={{ borderColor: RULE }}
            >
              {STUDIES.map((study) => (
                <li
                  key={study.who}
                  className="border-b py-6"
                  style={{ borderColor: RULE }}
                >
                  <p className="text-[15px] font-bold" style={{ color: NAVY }}>
                    {study.who}
                  </p>
                  <p
                    className="mt-2 text-[15.5px] leading-[1.9]"
                    style={{ color: BODY }}
                  >
                    {study.finding}
                  </p>
                  <p
                    className="mt-3 break-words text-[13px] leading-[1.7]"
                    style={{ color: WEAK }}
                  >
                    {study.citation}
                  </p>
                </li>
              ))}
            </ul>
            <p
              className="mt-8 text-[15.5px] leading-[1.9]"
              style={{ color: BODY }}
            >
              研究の流れと限界は、記事にくわしくまとめています。
              <Link
                href="/articles/ocean-shindan"
                className="ml-1 inline-block font-bold underline underline-offset-4"
                style={{ color: ACCENT }}
              >
                ビッグファイブとは何か →
              </Link>
            </p>
          </div>
        </section>

        {/* 32タイプ */}
        <section
          className="px-5 py-16 md:px-8 md:py-24"
          style={{ background: BAND }}
        >
          <div className="mx-auto max-w-[1080px]">
            <div className="max-w-[680px]">
              <SectionHeading>結果は、32のタイプで表します。</SectionHeading>
              <Lead>
                空・陸・海・未知の4つのグループに、8タイプずつ。どのタイプにも、フェルトのキャラクターがいます。
              </Lead>
            </div>
            {/* スマホは3列で6タイプ (4列だと「ストラテジスト」が2行に割れる)、PC は4列で8タイプ。 */}
            <ul className="mt-10 grid grid-cols-3 gap-x-3 gap-y-7 md:grid-cols-4 md:gap-x-6 md:gap-y-10">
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
                    sizes="(min-width: 768px) 220px, 30vw"
                    className="h-auto w-full max-w-[220px] rounded-[14px] md:rounded-[20px]"
                  />
                  <span
                    className="mt-2 whitespace-nowrap text-[14px] font-bold leading-snug md:text-[17px]"
                    style={{ color: NAVY }}
                  >
                    {type.title}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-10 text-center md:mt-12">
              <Link
                href="/types"
                className="inline-block rounded-full border bg-white px-8 py-3.5 text-[15px] font-bold transition-colors hover:bg-[#F7F6FE]"
                style={{ color: ACCENT, borderColor: "#CFCDF2" }}
              >
                32タイプをぜんぶ見る →
              </Link>
            </div>
          </div>
        </section>

        {/* 答えの扱い */}
        <section className="px-5 py-16 md:px-8 md:py-24">
          <div className="mx-auto max-w-[1080px]">
            <div className="max-w-[680px]">
              <SectionHeading>
                友達の答えは、あなたにしか見えません。
              </SectionHeading>
              <TermRows rows={HANDLING} />
            </div>
          </div>
        </section>

        {/* よくある質問 (すぐ上の表の下線が区切りになるので、線は引かない) */}
        <section className="px-5 pb-16 md:px-8 md:pb-24">
          <div className="mx-auto max-w-[1080px]">
            <div className="max-w-[680px]">
              <SectionHeading>よくある質問</SectionHeading>
              <div className="mt-8">
                <FAQAccordion items={faqItems} />
              </div>
            </div>
          </div>
        </section>

        {/* 運営 */}
        <section className="px-5 pb-16 md:px-8 md:pb-24">
          <div
            className="mx-auto max-w-[1080px] border-t pt-16 md:pt-24"
            style={{ borderColor: RULE }}
          >
            <div className="max-w-[680px]">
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
            </div>
          </div>
        </section>

        {/* 締め */}
        <section
          className="px-5 py-16 text-center md:px-8 md:py-20"
          style={{
            background: BAND,
            borderTopLeftRadius: "50% 28px",
            borderTopRightRadius: "50% 28px",
          }}
        >
          <p
            className="text-[clamp(21px,5.8vw,24px)] font-bold leading-[1.5] md:text-[28px]"
            style={{ color: NAVY, fontFeatureSettings: PALT }}
          >
            50問、3分ほどです。
          </p>
          <Link
            href="/diagnosis"
            className="sora-cta mt-7 inline-block w-full max-w-[380px] rounded-full px-10 py-4 text-center text-[18px] font-bold transition-all duration-150 hover:translate-y-px active:translate-y-0.5 md:text-[20px]"
            style={{ boxShadow: "0 8px 20px rgba(91,91,239,0.30)" }}
          >
            無料で診断をはじめる{" "}→
          </Link>
        </section>
      </main>

      <TopFooter locale="ja" />
    </div>
  );
}
