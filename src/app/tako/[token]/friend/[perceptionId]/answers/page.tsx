import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { MeStickyHeader } from "@/components/result/MeStickyHeader";
import { FriendAnswerRow, RAW_ANSWERS_UNAVAILABLE } from "@/components/result/FriendRawAnswers";
import TopHeader from "@/components/top/TopHeader";
import {
  friendPreviewQuery, friendPreviewScale, friendPreviewType, getPaidFriendResult,
  readFriendScale, type FriendIndividualPageProps,
} from "@/lib/friend-individual-result";
import {
  FRIEND_QUESTIONS_V2_PAGE_1, FRIEND_QUESTIONS_V2_PAGE_2, FRIEND_QUESTIONS_V2_PAGE_3,
} from "@/lib/friend-questions-v2";
import { mockTakoData } from "@/lib/tako-mock";
import type { AnswerValue } from "@/lib/types";

export const metadata: Metadata = {
  title: "友達の生の回答",
  robots: { index: false, follow: false },
};

export default async function FriendAnswersPage({ params, searchParams }: FriendIndividualPageProps) {
  const { token, perceptionId } = await params;
  const sp = await searchParams;
  const preview = friendPreviewType(sp);
  const backHref = `/tako/${encodeURIComponent(token)}${preview ? friendPreviewQuery(sp) : ""}`;
  let owner: string;
  let perceiver: string;
  let message: string | undefined;
  let scale: AnswerValue[] | null;
  if (preview) {
    if (sp.lock === "1") redirect(backHref);
    const data = mockTakoData(preview, "ja", typeof sp.friends === "string" ? Number(sp.friends) : undefined);
    const friend = data.friends.find((f) => f.perceptionId === perceptionId);
    if (!friend) notFound();
    owner = data.user.display_name || "あなた";
    perceiver = friend.name;
    message = friend.message;
    scale = friendPreviewScale(preview, perceptionId);
  } else {
    const { user, perception } = await getPaidFriendResult(token, perceptionId);
    owner = user.display_name?.trim() || "あなた";
    perceiver = perception.perceiver_name?.trim() || "友達";
    message = perception.owner_message?.trim();
    scale = await readFriendScale(user.id, perception.friend_answer_id);
    if (perception.friend_answer_id && !scale) notFound();
  }

  return (
    <>
      <MeStickyHeader
        locale="ja"
        showUnlockCta={false}
        reportCta={
          <Link href={backHref} className="inline-flex min-h-10 items-center rounded-full border border-[#E3E6F5] bg-white px-4 text-sm font-bold text-[#2E2E5C] hover:bg-[#F4F4FE]">
            ← みんなから見た自分に戻る
          </Link>
        }
      >
        <TopHeader locale="ja" />
      </MeStickyHeader>
      <main className="body-gothic mx-auto min-h-dvh max-w-[560px] break-words px-4 pb-10 pt-4 text-[#2E2E5C]">
        <h1 className="mb-4 mt-6 text-2xl font-black">{perceiver}さんの生の回答</h1>
        <p className="rounded-xl bg-[#F4F4FE] px-4 py-3 text-sm leading-relaxed">
          これは{perceiver}さんから見えた、あなたの一面です。正解・不正解はありません。
        </p>
        {message && (
          <section className="my-4 rounded-xl border border-[#EFE3C8] bg-[#FFFBF0] p-4">
            <h2 className="text-sm font-bold">{perceiver}さんからのメッセージ</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{message}</p>
          </section>
        )}
        {scale ? [FRIEND_QUESTIONS_V2_PAGE_1, FRIEND_QUESTIONS_V2_PAGE_2, FRIEND_QUESTIONS_V2_PAGE_3].map((group) => (
          <section key={group[0].id} className="mt-7">
            <h2 className="border-b-2 border-[#E3E6F5] pb-2 text-lg font-black">{group[0].id}〜{group[group.length - 1].id}問</h2>
            <ol className="divide-y divide-[#E3E6F5]" start={group[0].id}>
              {group.map((question) => (
                <li key={question.id}><FriendAnswerRow question={question} owner={owner} value={scale[question.id - 1]} viewer={`${perceiver}さん`} /></li>
              ))}
            </ol>
          </section>
        )) : <p className="mt-6 text-sm">{RAW_ANSWERS_UNAVAILABLE}</p>}
      </main>
    </>
  );
}
