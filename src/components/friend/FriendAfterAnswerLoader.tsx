"use client";

// 友達が30問に答え終えたあと、結果(答え終えた画面)へ移る前に出す短い待ち画面 (2026-12-02 見本)。
//   回答は「結果を見る」を押した時点で保存済み。この画面のあいだに、次は自分も診断する番だと伝える。
//   自己診断の解析待ちが友達診断を紹介しているのと同じ形で、部品も同じ (DiagnosisAnalyzingLoader)。
//   - 3枚: 回答が届く / 次はあなたの番 (50問) / 診断したら、招待した本人にも答えてもらえる。
//   - 押すボタンは無い。AFTER_ANSWER_TOTAL_MS が経つと onDone を呼ぶ。
//   - 自己診断の待ち画面は延ばすたびに結果まで来ない人が増えたので、短くする (合計11.5秒)。
//   - 「答えるとお返しに答えてもらえる」とは書かない (実際は診断のあと招待を送る必要がある)。
import { useEffect, useMemo, useRef } from "react";
import { DiagnosisAnalyzingLoader } from "@/components/DiagnosisAnalyzingLoader";
import type { AnalyzingSlide } from "@/i18n/diagnosis";

// 3枚目はトーク画面の返事が出るまで約4秒かかるので、返事を読める長さにする。
const SLIDE_DURATIONS_MS = [3500, 3500, 4500];
export const AFTER_ANSWER_TOTAL_MS = SLIDE_DURATIONS_MS.reduce((sum, ms) => sum + ms, 0);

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
      // ② 次はあなたの番: 50問に答えると、自分の性格タイプが分かる。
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
      text: "次はあなたの番！約5分で\nあなたのタイプが分かる",
      highlight: "あなたの番！",
    },
    {
      // ③ 診断したら、招待した本人にも自分のことを答えてもらう (招待を送る形)。
      visual: {
        kind: "chat",
        message: "私のこと何%分かってる？",
        linkLabel: "友達診断リンク",
        readLabel: "既読",
        friendFace: OWNER_FACE,
        reply: "やってみる！",
      },
      tint: "#F1ECFA",
      text: `診断したら、${who}にも\nあなたのことを答えてもらおう`,
      highlight: "答えてもらおう",
    },
  ];
}

export function FriendAfterAnswerLoader({
  ownerName,
  onDone,
}: {
  // 招待した本人の名前。取得できなかったときは null (「友達」と表示する)。
  ownerName: string | null;
  onDone: () => void;
}) {
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);
  useEffect(() => {
    const timeout = setTimeout(() => onDoneRef.current(), AFTER_ANSWER_TOTAL_MS);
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
    />
  );
}
