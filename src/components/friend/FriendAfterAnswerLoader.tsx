"use client";

// 友達が30問に答え終えたあと、結果(答え終えた画面)へ移る前に出す短い待ち画面 (v2: 2026-12-03)。
//   回答は「結果を見る」を押した時点で保存済み。この画面のあいだに、次は自分も診断する番だと伝える。
//   自己診断の解析待ちが友達診断を紹介しているのと同じ形で、部品も同じ (DiagnosisAnalyzingLoader)。
//   - 3枚: 回答が届く / 招待した本人の答えと比べている (理解度) / 次はあなたの番 (50問)。
//   - 3枚目の「タイプ判明！」の印が出たら、進行バーの代わりにボタン2つを出して止まる
//     (自分も診断する / 理解度の結果を見る)。自動では移らない。
//   - v1 (2026-12-02) は押すものが無く、最後の1枚が「診断したら、〇〇さんにも答えてもらおう」という
//     頼みごとで終わっていた。2枚目の印もカードが去る直前に出てほとんど見えなかった。
//   - 待つ長さは v1 とそろえる (合計11.5秒)。自己診断の待ち画面は延ばすたびに結果まで来ない人が増えた。
//   - 「答えるとお返しに答えてもらえる」とは書かない (実際は診断のあと招待を送る必要がある)。
import { useEffect, useMemo, useRef, useState } from "react";
import { DiagnosisAnalyzingLoader } from "@/components/DiagnosisAnalyzingLoader";
import { GuideDiagnoseButton } from "@/components/result/GuideDiagnoseButton";
import type { AnalyzingSlide } from "@/i18n/diagnosis";

// 各スライドの長さ。どれも、絵の最後の動き (届いた印・ギャップ発見のスタンプ) が
// 出きってから約0.5秒見せて次へ進む。3枚目はスタンプが出た瞬間にボタンを出す。
//   1枚目: 届いた印 (赤い「1」) が出きるのが約2.9秒。
//   2枚目: 「ギャップ発見！」のスタンプが出きるのが約4.0秒 (DiagnosisAnalyzingLoader の GapVisual)。
//   3枚目: 「タイプ判明！」のスタンプが出るのが3.25秒 (QuestionsVisual)。
const SLIDE_DURATIONS_MS = [3400, 4500, 3600];
export const AFTER_ANSWER_TOTAL_MS = SLIDE_DURATIONS_MS.reduce((sum, ms) => sum + ms, 0);

// 「自分も診断する」が出るときのきらめき。ボタンの両端と上の縁から外へ弾ける
// (x / y はボタンの幅・高さに対する位置 %、dx / dy は飛ぶ距離 px)。色はスライドのスタンプと同じ。
const CTA_SPARKS = [
  { x: 3, y: 50, dx: -42, dy: -34, size: 20, color: "#F6C544" },
  { x: 2, y: 55, dx: -48, dy: 24, size: 15, color: "#FF8FB1" },
  { x: 24, y: 0, dx: -20, dy: -40, size: 16, color: "#8E8EF5" },
  { x: 50, y: 0, dx: 0, dy: -46, size: 19, color: "#F6C544" },
  { x: 76, y: 0, dx: 20, dy: -40, size: 16, color: "#FF8FB1" },
  { x: 98, y: 45, dx: 48, dy: -24, size: 15, color: "#8E8EF5" },
  { x: 97, y: 50, dx: 42, dy: 34, size: 20, color: "#F6C544" },
];
// ボタンが弾んで一番大きくなるころに、きらめきを出す。
const CTA_SPARK_AT_MS = 250;
// 「理解度の結果を見る」は、ボタンが出きってから出す。
const SEE_RESULT_AT_MS = 550;

// 名前はカードの文や絵の中の札に入る。長い名前は途中で切る (ようこそ画面と同じ)。
const NAME_MAX_CHARS = 6;
// 絵の中の、招待した本人の顔 (ゴーレム。ようこそ画面と同じ)。
const OWNER_FACE = "/characters/face/golem_R.webp";

function buildSlides(who: string): AnalyzingSlide[] {
  return [
    {
      // ① 回答の行き先: 自分の回答が、招待した本人に届く。
      visual: {
        kind: "deliver",
        sheetLabel: "あなたの回答",
        recipientName: who,
        recipientFace: OWNER_FACE,
      },
      tint: "#EAF6F9",
      text: `${who}に\nあなたの回答を届けています`,
      highlight: "あなたの回答",
    },
    {
      // ② 理解度: 招待した本人の自己診断と、あなたの回答を比べている。
      //    答え終えた画面の「理解度」と「一番のギャップ」の予告 (ひし形 = 本人、丸 = あなた)。
      visual: {
        kind: "gap",
        badge: "ギャップ発見！",
        selfLabel: who,
        friendLabel: "あなた",
      },
      tint: "#FDEFF4",
      text: `${who}との\n答え合わせをしています`,
      highlight: "答え合わせ",
    },
    {
      // ③ 次はあなたの番: 50問に答えると、自分の性格タイプが分かる。
      //    質問は自己診断の実際の質問 (誘う・誘われる) を、図に収まる長さに縮めたもの。
      visual: {
        kind: "questions",
        question: "誘われるのを待つより、\n自分から誘うほうだ",
        total: 50,
        unit: "問",
        badge: "タイプ判明！",
      },
      tint: "#EEF7E9",
      // 約5分は診断ページの説明 (i18n/ja/diagnosis.ts) と同じ。実測の中央値は5.3分 (2026-12-02)。
      // 1行目は呼びかけだけ、2行目に中身 (文の途中で改行しない)。
      text: "次はあなたの番！\n約5分であなたのタイプが分かる",
      highlight: "あなたの番！",
    },
  ];
}

export function FriendAfterAnswerLoader({
  ownerName,
  diagnoseHref,
  inviteCode,
  trackSource,
  onFinished,
  onSeeResult,
}: {
  // 招待した本人の名前。取得できなかったときは null (「友達」と表示する)。
  ownerName: string | null;
  // 「自分も診断する」の行き先。答え終えた画面のボタンと同じ (?source=招待コード)。
  diagnoseHref: string;
  inviteCode?: string;
  // 指定時だけ「自分も診断する」を friend_to_diagnosis_clicked (metadata.source) で計測する。
  trackSource?: string;
  // 3枚を見終えて、ボタンが出たとき (1回だけ)。
  onFinished?: () => void;
  // 「理解度の結果を見る」を押したとき。
  onSeeResult: () => void;
}) {
  const [finished, setFinished] = useState(false);
  const onFinishedRef = useRef(onFinished);
  useEffect(() => {
    onFinishedRef.current = onFinished;
  }, [onFinished]);
  useEffect(() => {
    const timeout = setTimeout(() => {
      setFinished(true);
      onFinishedRef.current?.();
    }, AFTER_ANSWER_TOTAL_MS);
    return () => clearTimeout(timeout);
  }, []);

  const content = useMemo(() => {
    const chars = ownerName ? Array.from(ownerName) : [];
    const short =
      chars.length > NAME_MAX_CHARS ? `${chars.slice(0, NAME_MAX_CHARS).join("")}…` : chars.join("");
    const who = short ? `${short}さん` : "友達";
    return {
      slides: buildSlides(who),
      steps: ["回答を送信", "理解度を計算", "結果ページを作成"],
    };
  }, [ownerName]);

  return (
    <DiagnosisAnalyzingLoader
      steps={content.steps}
      totalMs={AFTER_ANSWER_TOTAL_MS}
      slides={content.slides}
      slideDurationsMs={SLIDE_DURATIONS_MS}
      slidesLabel="ワタシのトリセツ"
      // 止まったら左右の奥のカードを消し、正面のカードとボタンだけの1列にする。
      slidesSettled={finished}
      footer={
        finished ? (
          // 幅はカードの中の絵の帯 (340 − 左右の余白14) にそろえ、カードとボタンの端を1本の線にする。
          <div className="flex w-[340px] max-w-full flex-col items-center px-3.5">
            {/* 「自分も診断する」は下から弾んで出て、両端と上にきらめきが弾ける。
                そのあと光の帯がときどき横切る (globals.css の after-cta-*)。 */}
            <div className="relative w-full">
              <div className="after-cta-pop after-cta-shine">
                <GuideDiagnoseButton href={diagnoseHref} trackSource={trackSource} inviteCode={inviteCode}>
                  自分も診断する
                </GuideDiagnoseButton>
              </div>
              {CTA_SPARKS.map((spark, i) => (
                <span
                  key={i}
                  className="slide-sparkle pointer-events-none absolute"
                  style={
                    {
                      left: `${spark.x}%`,
                      top: `${spark.y}%`,
                      "--dx": `${spark.dx}px`,
                      "--dy": `${spark.dy}px`,
                      animationDelay: `${CTA_SPARK_AT_MS + i * 45}ms`,
                    } as React.CSSProperties
                  }
                  aria-hidden
                >
                  <svg width={spark.size} height={spark.size} viewBox="0 0 24 24" fill={spark.color} className="block">
                    <path d="M12 0c1.2 6.6 5.4 10.8 12 12-6.6 1.2-10.8 5.4-12 12-1.2-6.6-5.4-10.8-12-12 6.6-1.2 10.8-5.4 12-12z" />
                  </svg>
                </span>
              ))}
            </div>
            {/* 結果を見るほうは、ボタンが出きってから静かに出す。 */}
            <button
              type="button"
              onClick={onSeeResult}
              className="animate-fade-in mt-2 inline-flex items-center gap-1 rounded-full px-4 py-2.5 text-[13px] font-bold text-[#2E2E5C]/60 transition-colors hover:text-[#2E2E5C]"
              style={{ animationDelay: `${SEE_RESULT_AT_MS}ms` }}
            >
              理解度の結果を見る
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <polyline points="9 6 15 12 9 18" />
              </svg>
            </button>
          </div>
        ) : undefined
      }
    />
  );
}
