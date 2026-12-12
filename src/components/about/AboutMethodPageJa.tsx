// /about/method (日本語)。2026-12-12 新設。
//
// ねらい: 診断の作り方 (質問・点数・タイプ)、土台にしている研究、この診断で分からないことを、
// 隠さずに1ページで確かめられるようにする。/about (メッセージのページ) からリンクする。
// 数字はコードと同じもの: 自分50問 (逆向き20問) / 友達30問 / 7段階 / 小項目は5問ずつ /
// 32タイプは5因子それぞれを 0〜10 点の真ん中 (5点) で分ける (src/lib/thirty-two-types.ts)。
// 問いや段階の文言を変えたら、ここも直す (src/lib/questions.ts / friend-questions-v2.ts / LikertScale.tsx)。

import TopFooter from "@/components/top/TopFooter";
import TopHeader from "@/components/top/TopHeader";
import { AboutViewTracker } from "@/components/about/AboutViewTracker";
import methodScene from "../../../public/article-scenes/bigfive-measurement.webp";
import {
  BODY,
  ClosingCta,
  NAVY,
  NoteBox,
  PageHeader,
  PageShell,
  Para,
  Quote,
  RULE,
  SECTION_GAP,
  SceneImage,
  SectionHeading,
  SummaryBox,
  TermRows,
  TextLink,
  WEAK,
} from "@/components/about/AboutJaParts";

const SUMMARY = [
  {
    lead: "質問は、ふだんの場面での行動を聞きます。",
    rest: "自分を言葉で評価してもらう聞き方はしません。",
  },
  {
    lead: "50問のうち20問は、逆向きに数えます。",
    rest: "何にでも「そう思う」と答える癖で、点数が片寄らないようにするためです。",
  },
  {
    lead: "土台は Big Five の研究です。",
    rest: "もとにした論文の出典を、すべて載せています。",
  },
  {
    lead: "分からないことも、書いています。",
    rest: "たとえば、真ん中に近い因子はタイプが入れ替わりやすいことです。",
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
        5つの因子を、それぞれ2つの小項目に分けています。たとえば同じ外向性でも、人前ではっきり意見を言えることと、誰にでも親しく接することは、別のものです。小項目に分けると、その違いが点数に出ます。
        <span
          className="mt-4 block overflow-hidden rounded-[6px] border"
          style={{ borderColor: RULE }}
        >
          {FACETS.map(([factor, facets], index) => (
            <span
              key={factor}
              className={`grid grid-cols-[96px_1fr] gap-3 px-4 py-2.5 text-[14px] leading-[1.7] md:grid-cols-[120px_1fr] ${index > 0 ? "border-t" : ""}`}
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
    term: "自分の診断は50問",
    body: "小項目ごとに5問ずつ、あわせて50問です。答え終わるまで、3分ほどかかります。",
  },
  {
    term: "友達の診断は30問",
    body: "友達には、同じ10の小項目を3問ずつ、あわせて30問で聞きます。自分の答えと同じ物差しにそろえてあるので、小項目ごとに点数を並べて比べられます。",
  },
  {
    term: "問いの形",
    body: (
      <>
        「自分は社交的だ」のように、自分を言葉で評価してもらう聞き方はしません。かわりに、
        <Quote>みんなで「どこ行く？」となったら、自分から候補を出す。</Quote>
        のように、ふだんの場面でどう動くかを聞きます。
      </>
    ),
  },
  {
    term: "答え方",
    body: "「強くそう思う」から「強くそう思わない」までの7段階から選びます。真ん中の「どちらでもない」も選べます。",
  },
  {
    term: "逆向きの問い",
    body: (
      <>
        50問のうち20問は、「そう思う」に近いほど点数が下がる向きで数えます。たとえば
        <Quote>言いたいことがあっても、空気を読んで飲み込むことが多い。</Quote>
        に「そう思う」と答えると、主張力は低めに出ます。何にでも「そう思う」と答えてしまう癖で、点数が片寄らないようにするためです。
      </>
    ),
  },
  {
    term: "32のタイプ",
    body: "5つの因子それぞれで、0〜10点の真ん中より上か下かを見ます。2通りが5つなので、組み合わせは32通りです。その1つずつに、名前とキャラクターを用意しています。",
  },
];

const UNKNOWNS =
  "真ん中に近い因子は、1問の答えが変わるだけで、別のタイプになることがあります。小項目ごとの質問は5問なので、研究で使う長い質問紙より、点数が動きやすくなります。点数は、答えたときのあなた自身の見方で、行動を測ったものではありません。また、高いほうが良い、低いほうが良いという因子はありません。";

const STUDIES: { who: string; finding: string; citation: string }[] = [
  {
    who: "Luft・Ingham（1955）",
    finding:
      "自分と他人がそれぞれ知っている部分を、4つの窓に分けて表しました。自分は気づいていないのに、ほかの人は知っている部分が「盲点の窓」です。",
    citation:
      "Luft, J., & Ingham, H. (1955). The Johari window, a graphic model of interpersonal awareness. Proceedings of the Western Training Laboratory in Group Development. Los Angeles: University of California, Los Angeles.",
  },
  {
    who: "Goldberg（1990）",
    finding:
      "性格を表すたくさんの言葉を整理すると、5つの因子にまとまることを示しました。Big Five の土台になった研究の1つです。",
    citation:
      "Goldberg, L. R. (1990). An alternative “description of personality”: The Big-Five factor structure. Journal of Personality and Social Psychology, 59(6), 1216–1229.",
  },
  {
    who: "DeYoung ほか（2007）",
    finding:
      "5つの因子は、それぞれ2つの側面に分かれると報告しています。この診断が、各因子を2つの小項目で測っているのは、この考え方によるものです。",
    citation:
      "DeYoung, C. G., Quilty, L. C., & Peterson, J. B. (2007). Between facets and domains: 10 aspects of the Big Five. Journal of Personality and Social Psychology, 93(5), 880–896.",
  },
  {
    who: "Fleeson（2001）",
    finding:
      "大学生に2〜3週間、1日5回ずつふるまいを記録してもらうと、同じ人でも状態は大きく揺れていました。それでも1週間分の平均は人ごとにほぼ決まっていて、次の週とも高い一致を示しました。",
    citation:
      "Fleeson, W. (2001). Toward a structure- and process-integrated view of personality: Traits as density distributions of states. Journal of Personality and Social Psychology, 80(6), 1011–1027.",
  },
  {
    who: "Mischel・Shoda（1995）",
    finding:
      "人のふるまいが状況ごとに変わること自体を、性格の一部としてとらえました。「この状況ではこうする」という組み合わせ方が、人ごとに安定していると考えます。",
    citation:
      "Mischel, W., & Shoda, Y. (1995). A cognitive-affective system theory of personality: Reconceptualizing situations, dispositions, dynamics, and invariance in personality structure. Psychological Review, 102(2), 246–268.",
  },
  {
    who: "Epstein（1979）",
    finding:
      "ふるまいを1回だけで見るより、何回分も平均したほうが、その人の傾向をはるかに安定してとらえられることを示しました（集積の原理）。",
    citation:
      "Epstein, S. (1979). The stability of behavior: I. On predicting most of the people much of the time. Journal of Personality and Social Psychology, 37(7), 1097–1126.",
  },
  {
    who: "Vazire（2010）",
    finding:
      "自分と他人のどちらが正確に分かるかは、性格の面によって違うと示しました。不安のように外から見えにくいものは自分のほうが、知性や創造性のように評価が絡むものは他人のほうが正確でした。",
    citation:
      "Vazire, S. (2010). Who knows what about a person? The self–other knowledge asymmetry (SOKA) model. Journal of Personality and Social Psychology, 98(2), 281–300.",
  },
  {
    who: "Connelly・Ones（2010）",
    finding:
      "4万人を超えるデータをまとめ、親しい人による評価が、その人の行動をよく言い当てると報告しています。友達に答えてもらう意味は、ここにあります。",
    citation:
      "Connelly, B. S., & Ones, D. S. (2010). An other perspective on personality: Meta-analytic integration of observers' accuracy and predictive validity. Psychological Bulletin, 136(6), 1092–1122.",
  },
];

export default function AboutMethodPageJa() {
  return (
    <PageShell>
      <AboutViewTracker page="about_method" />
      <TopHeader locale="ja" />

      <main className="flex-1">
        <PageHeader
          crumbs={[
            { label: "ホーム", href: "/" },
            { label: "サービスについて", href: "/about" },
            { label: "診断の作り方" },
          ]}
          label="診断の作り方"
          title={
            <>
              <span className="inline-block">点数の出し方を、</span>
              <span className="inline-block">ぜんぶ書いておきます。</span>
            </>
          }
          lead={[
            "何をどう数えているかが分かれば、結果をどこまで信じるかを、自分で決められます。このページには、質問の作り方から点数の出し方、土台にしている研究、この診断で分からないことまでをまとめています。",
          ]}
        />

        <div className="px-5 pb-20 md:px-8 md:pb-28">
          <div className="mx-auto max-w-[760px]">
            <SummaryBox title="このページの要点" items={SUMMARY} />

            <section className={SECTION_GAP}>
              <SectionHeading>
                5つの因子を、10の小項目に分けて測ります。
              </SectionHeading>
              <Para>
                ワタシのトリセツは、性格を Big Five
                の5つの因子で表します。外向性、協調性、開放性、誠実性、神経症傾向の5つです。自分の診断も友達の診断も、同じ10の小項目で聞いています。
              </Para>
              <TermRows rows={METHOD} />
              <NoteBox label="この診断で分からないこと">{UNKNOWNS}</NoteBox>
            </section>

            <section className={SECTION_GAP}>
              <SectionHeading>
                土台にしているのは、Big Five の研究です。
              </SectionHeading>
              <Para>
                Big Five
                は、人の性格を5つの因子の強さで表す考え方です。別々の研究者が別々の方法で調べても同じ5つにたどり着いたことから、いまの性格研究の標準になっています。この診断の作りに関わる研究を、出典とあわせて紹介します。
              </Para>
              <SceneImage
                src={methodScene}
                alt="フェルトのゾウとトラが、机で回答用紙に印を付けている"
              />
              <div className="mt-8 space-y-7">
                {STUDIES.map((study) => (
                  <div key={study.who}>
                    <h3
                      className="text-[17px] font-bold leading-snug md:text-[19px]"
                      style={{ color: NAVY }}
                    >
                      {study.who}
                    </h3>
                    <p
                      className="mt-2 text-[15px] leading-[2]"
                      style={{ color: BODY }}
                    >
                      {study.finding}
                    </p>
                    <p
                      className="mt-2 break-words text-[12px] leading-[1.7]"
                      style={{ color: WEAK }}
                    >
                      {study.citation}
                    </p>
                  </div>
                ))}
              </div>
              <Para>
                研究の流れと限界は、記事「
                <TextLink href="/articles/ocean-shindan">
                  ビッグファイブとは何か
                </TextLink>
                」にまとめています。この診断がなぜ友達にも答えてもらうのかは、
                <TextLink href="/about">サービスについて</TextLink>
                のページに書いています。
              </Para>
            </section>

            <ClosingCta
              title="読んで気になったら、実際に答えてみてください。"
              note="50問で、3分ほどです。"
            />
          </div>
        </div>
      </main>

      <TopFooter locale="ja" />
    </PageShell>
  );
}
