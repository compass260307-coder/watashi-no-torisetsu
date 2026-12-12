// /about (日本語) のページ。2026-12-12 作り直し。
//
// ねらい: ワタシのトリセツを知りたくて来た人に、好きになってもらう (ファンを増やす)。
// 伝えることは3つ。この順で見出しにする:
//   1. 性格は1つの顔ではない (人によって見せる性格が違う)
//   2. それでも変わらない本質がある
//   3. 集まった答えから、いずれ独自の性格の理論をつくる
// 質問や点数の出し方・研究・分からないことの詳しい話は /about/method に置き、ここからリンクする。
//
// 書くときの決まり:
//   - 研究は実在するものだけ。出典は /about/method に全文を載せる (Fleeson 2001 など)。
//   - 「本質が分かります」とは言い切らない。結果ページに「どの友達から見ても重なるところ」を
//     はっきり出す表示はまだないため、「本質に近づいていく」までにとどめる。
//   - 3 のデータの使い方は、プライバシーポリシーの「統計情報として、改善・研究・公表等に利用」の範囲で書く。
// en / id は AboutPageContent のまま。

import FAQAccordion from "@/components/FAQAccordion";
import { AboutViewTracker } from "@/components/about/AboutViewTracker";
import TopFooter from "@/components/top/TopFooter";
import TopHeader from "@/components/top/TopHeader";
import Image from "next/image";
import { faqItems } from "@/lib/faq-data";
import heroScene from "../../../public/article-scenes/johari-no-mado-2.webp";
import {
  ACCENT,
  ClosingCta,
  NAVY,
  NoteBox,
  OutlineButton,
  PageHeader,
  PageShell,
  Para,
  SECTION_GAP,
  SceneImage,
  SectionHeading,
  StepsCard,
  SummaryBox,
  TermRows,
  TextLink,
} from "@/components/about/AboutJaParts";

const SUMMARY = [
  {
    lead: "性格は、1つの顔ではありません。",
    rest: "同じ人でも、相手や場面によって、見せる性格は変わります。",
  },
  {
    lead: "それでも、変わらないところがあります。",
    rest: "いくつもの顔を重ねると、真ん中にあるあなたが見えてきます。",
  },
  {
    lead: "集まった答えから、新しい性格の見方をつくります。",
    rest: "いずれは、ワタシのトリセツ独自の理論として形にしたいと考えています。",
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
    body: "友達が入れた名前とひとことは、あなたの結果ページに表示されます。結果ページは、URLを知っている人だけが開けます。",
  },
  {
    term: "つながり",
    body: "知らない人とつながる機能も、画面に出る広告もありません。診断を頼む相手は、あなたが選びます。",
  },
  {
    term: "答えの使い道",
    body: (
      <>
        あなたの結果を作るために使います。また、個人が分からない形に集計して、サービスを良くしたり、性格の研究に役立てたりします。くわしくは
        <TextLink href="/privacy">プライバシーポリシー</TextLink>
        に書いています。
      </>
    ),
  },
];

const OPERATOR_LINKS: { label: string; href: string }[] = [
  { label: "お問い合わせ", href: "mailto:support@watashi-torisetsu.com" },
  { label: "特定商取引法に基づく表記", href: "/legal/commerce" },
  { label: "プライバシーポリシー", href: "/privacy" },
  { label: "利用規約", href: "/terms" },
  { label: "運営会社", href: "https://sora-team.com" },
];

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
    <PageShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <AboutViewTracker page="about" />
      <TopHeader locale="ja" />

      <main className="flex-1">
        <PageHeader
          crumbs={[
            { label: "ホーム", href: "/" },
            { label: "サービスについて" },
          ]}
          label="ワタシのトリセツについて"
          title={
            <>
              <span className="inline-block">会う人ごとに、</span>
              <span className="inline-block">ちがう自分がいる。</span>
            </>
          }
          lead={[
            "職場の自分、地元の友達といるときの自分、家族の前の自分。少しずつ違うのに、どれも本当のあなたです。",
            "ワタシのトリセツは、そのいくつもの顔を、あなた自身と友達の答えから集めて、真ん中にあるあなたを探す性格診断です。",
          ]}
        />

        <div className="px-5 pb-20 md:px-8 md:pb-28">
          <div className="mx-auto max-w-[760px]">
            <SummaryBox title="このページで伝えたいこと" items={SUMMARY} />

            {/* 1. 性格は1つの顔ではない */}
            <section className={SECTION_GAP}>
              <SectionHeading>性格は、1つの顔ではありません。</SectionHeading>
              <Para>
                会議ではきっちり進行役なのに、友達との旅行では予定を何も決めない。初対面ではおとなしいのに、慣れた相手の前では一番よくしゃべる。そんな自分に、思い当たることはありませんか。
              </Para>
              <Para>
                これは、裏表があるということではありません。相手や場面に合わせて、性格のちがう面が前に出ているだけです。後輩の前では頼れる先輩になり、親友の前では少し甘えたくなる。どちらも、あなたの中にもともとある顔です。
              </Para>
              <Para>
                ところが、ふつうの性格診断は、自分ひとりで答えます。答えるときに思い浮かべるのは、そのとき頭にある、いくつかの場面の自分です。だから結果に映るのは、たくさんある顔のうちの、ほんの一部になります。
              </Para>
              <SceneImage
                src={heroScene}
                alt="フェルトの家の窓から顔を出すキツネと、それを外から見ているイヌ"
                priority
              />
              <Para>
                あなたのほかの顔を知っているのは、その顔を見てきた人たちです。心理学では、自分は気づいていないのに、ほかの人は知っている部分を
                <TextLink href="/articles/johari-no-mado">
                  「盲点の窓」
                </TextLink>
                と呼びます。ワタシのトリセツが友達にも答えてもらうのは、その窓の向こうを見るためです。
              </Para>
              <Para>
                友達が答えてくれるのは、その人の前で見せているあなたです。職場の友達と、学生時代の友達とでは、答えが違って当然です。そのずれは、まちがいではありません。あなたの性格の広がりです。
              </Para>
            </section>

            {/* 2. 変わらない本質 */}
            <section className={SECTION_GAP}>
              <SectionHeading>
                それでも、変わらないところがあります。
              </SectionHeading>
              <Para>
                見せる顔がいくつもあるなら、本当の性格なんてないのでは。そう思うかもしれません。でも、たくさんの顔を並べてみると、どの顔にも通っている芯のようなものがあります。
              </Para>
              <Para>
                心理学者の Fleeson
                は、人のふるまいを何週間にもわたって、1日に何度も記録しました。すると、同じ人でも、ふるまいは日によって、場面によって大きく揺れていました。ところが、その揺れの真ん中は人ごとにほぼ決まっていて、別の週に測っても、あまり変わりませんでした。
              </Para>
              <Para>
                揺れるのは、外に見える顔です。揺れの真ん中にあるのが、その人らしさです。わたしたちは、それをあなたの本質と呼んでいます。
              </Para>
              <Para>
                1人の友達の答えは、どうしてもその人の前で見せる顔に寄ります。けれど、何人もの答えを重ねると、それぞれの片寄りが打ち消し合って、真ん中が浮かび上がってきます。答えてくれる友達が増えるほど、あなたの本質に近づいていきます。
              </Para>
              <Para>
                本質は、1回の診断ですぐに分かるものではありません。自分の答えと、友達の答え。そのずれと、重なり。少しずつ集めて、見えてくるものだと考えています。
              </Para>
              <NoteBox label="紹介した研究">
                Fleeson（2001）は、性格を「ふるまいの揺れの分布」としてとらえる研究です。出典と、ほかに土台にしている研究は、
                <TextLink href="/about/method">診断の作り方</TextLink>
                のページに載せています。
              </NoteBox>
            </section>

            {/* 3. 独自の理論 */}
            <section className={SECTION_GAP}>
              <SectionHeading>
                集まった答えから、新しい性格の見方をつくります。
              </SectionHeading>
              <Para>
                これまでの性格の研究は、その多くが、本人が自分について答えたデータをもとに進められてきました。まわりの人がどう見ているかを、本人の答えと同じ物差しで、たくさん集めるのは簡単ではないからです。
              </Para>
              <Para>
                ワタシのトリセツには、本人の答えと、その人を知る友達の答えが、同じ10の小項目で集まっています。1人について、何人もの目から見た答えが並びます。
              </Para>
              <Para>
                このデータからは、これまで見えにくかったことが分かるかもしれません。どんな性格の人ほど、相手によって見せる顔が変わるのか。どの性格の面は、誰から見ても同じように映るのか。自分の思う自分と、まわりの思う自分がそろいやすいのは、どんな関係のときなのか。
              </Para>
              <Para>
                個人が分からない形にまとめたデータから、いずれは、ワタシのトリセツ独自の性格の理論をつくりたいと考えています。分かったことは、記事などで少しずつ公開していくつもりです。
              </Para>
              <Para>
                あなたの答えも、あなたのことを答えてくれた友達の答えも、その大切な材料になります。
              </Para>
            </section>

            {/* しくみ */}
            <section className={SECTION_GAP}>
              <SectionHeading>
                自分で答えて、友達にも答えてもらいます。
              </SectionHeading>
              <Para>
                自分の結果は、答え終わってすぐに見られます。友達が答えるたびに、その友達から見たあなたが、結果に1人ずつ加わっていきます。
              </Para>
              <StepsCard />
              <Para>
                質問の作り方、点数の出し方、土台にしている研究、この診断で分からないことは、別のページにまとめています。
              </Para>
              <OutlineButton href="/about/method">
                診断の作り方を読む →
              </OutlineButton>
            </section>

            {/* 32タイプ */}
            <section className={SECTION_GAP}>
              <SectionHeading>結果は、32のタイプで表します。</SectionHeading>
              <Para>
                タイプは、空・陸・海・未知の4つのグループに8つずつあります。どのタイプにも、フェルトでできたキャラクターがいます。
              </Para>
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
                      className="mt-2 whitespace-nowrap text-[13px] font-bold leading-snug md:text-[15px]"
                      style={{ color: NAVY }}
                    >
                      {type.title}
                    </span>
                  </li>
                ))}
              </ul>
              <Para>
                すべてのタイプは、
                <TextLink href="/types">32タイプの一覧</TextLink>
                で見られます。
              </Para>
            </section>

            {/* 答えの扱い */}
            <section className={SECTION_GAP}>
              <SectionHeading>
                友達の答えは、あなたの結果ページにだけ出ます。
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
              <Para>
                運営は、ワタシのトリセツ運営事務局です。ご意見やご質問は、下の「お問い合わせ」から送れます。
              </Para>
              <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-3">
                {OPERATOR_LINKS.map((link) => (
                  <li key={link.label}>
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
                      className="text-[14px] font-bold underline underline-offset-4"
                      style={{ color: ACCENT }}
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </section>

            <ClosingCta
              title="まずは、自分の知っている自分から。"
              note="50問で、3分ほどです。"
            />
          </div>
        </div>
      </main>

      <TopFooter locale="ja" />
    </PageShell>
  );
}
