import Link from "next/link";
import { FRIEND_COPY } from "@/i18n/friend";
import { FRIEND_QUESTIONS_V2, renderQuestionText, type FriendQuestionV2 } from "@/lib/friend-questions-v2";
import { FRIEND_RAW_ANSWERS_SOURCE } from "@/lib/paywall-source";
import type { AnswerValue } from "@/lib/types";
import { phraseWrapJa } from "@/lib/ja-phrase";
import { FriendAnswerScale } from "./FriendAnswerScale";
import { TakoUnlockCard } from "./TakoLockedBlock";

export const RAW_ANSWERS_UNAVAILABLE = "この回答は古い形式のため、1問ずつの表示ができません。";

// 質問は、友達が答えたときの画面 (FriendDiagnosisPage の質問) と同じ見た目で出す。
// value が無い行は、答えを伏せた入力欄 (どれも選ばれていない) になる。
export function FriendAnswerRow({ question, owner, value, viewer }: {
  question: FriendQuestionV2;
  owner: string;
  value?: AnswerValue;
  /** 読み上げ用の名前 (例 "ゆいさん")。 */
  viewer?: string;
}) {
  const { scaleLeft, scaleRight, scaleOptions } = FRIEND_COPY.ja;
  const who = viewer ?? "友達";
  return (
    <div className="break-words px-1 py-7">
      <p className="mb-2 text-center text-[12px] font-black tracking-[0.08em] text-[#5B5BEF]">
        Q{question.id}
      </p>
      <p className="phrase-jp mx-auto mb-6 max-w-3xl text-center text-[16px] font-bold leading-relaxed text-[#2E2E5C]">
        {phraseWrapJa(renderQuestionText(question.text, owner))}
      </p>
      <FriendAnswerScale
        value={value}
        label={value ? `${who}の答え：${scaleOptions[value]}` : `${who}の答えはロック中`}
        leftLabel={scaleLeft}
        rightLabel={scaleRight}
      />
    </div>
  );
}

// 未課金の入口で、鍵のカードの後ろにぼかして置く質問 (答えは伏せたまま。サーバーから送らない)。
const TEASER_QUESTION_ID = 5;

export function FriendRawAnswersEntry({ owner, viewer, answers, answersHref }: {
  owner: string;
  viewer: string;
  answers: AnswerValue[];
  answersHref?: string;
}) {
  const total = FRIEND_QUESTIONS_V2.length;
  const lockedQuestion = FRIEND_QUESTIONS_V2[TEASER_QUESTION_ID - 1];
  return (
    <section className="mb-8 min-w-0 break-words">
      <h2 className="text-[22px] font-black leading-tight text-[#2E2E5C]">{viewer}の生の回答</h2>
      <p className="body-gothic mt-2 text-[17px] leading-[1.4] text-[#1A1A1A]">
        {viewer}があなたについて答えた{total}問を、確認することができます。
      </p>
      {/* 回答用紙: 友達診断の質問画面と同じ白いカード・区切り線。 */}
      <div className="mt-5 overflow-hidden rounded-2xl border border-[#2E2E5C]/10 bg-white shadow-[0_2px_10px_rgba(42,58,92,0.08)]">
        <div className="divide-y divide-[#2E2E5C]/10 px-3">
          {answers.map((value, i) => (
            <FriendAnswerRow key={i} question={FRIEND_QUESTIONS_V2[i]} owner={owner} value={value} viewer={viewer} />
          ))}
        </div>
        {!answersHref && (
          <div className="grid min-w-0 grid-cols-1 items-center border-t border-[#2E2E5C]/10">
            <div aria-hidden="true" className="pointer-events-none col-start-1 row-start-1 select-none px-4 opacity-50 blur-[2px]">
              <FriendAnswerRow question={lockedQuestion} owner={owner} viewer={viewer} />
            </div>
            <div className="relative col-start-1 row-start-1 flex justify-center px-4 pb-5 pt-7">
              <TakoUnlockCard
                title="今すぐロックを解除"
                description={`ここから先には、${viewer}の残り${total - 1}問の回答が書かれています。`}
                buttonLabel="今すぐロックを解除"
                source={FRIEND_RAW_ANSWERS_SOURCE}
                friendName={viewer}
              />
            </div>
          </div>
        )}
      </div>
      {answersHref && (
        <Link href={answersHref} className="mt-4 inline-flex max-w-full items-center justify-center rounded-full border border-[#E3E6F5] bg-white px-6 py-3 text-[14px] font-black text-[#2E2E5C] shadow-[0_1px_4px_rgba(46,46,92,0.08)] transition-colors hover:bg-[#F4F4FE]">
          {total}問すべての回答を見る
        </Link>
      )}
    </section>
  );
}
