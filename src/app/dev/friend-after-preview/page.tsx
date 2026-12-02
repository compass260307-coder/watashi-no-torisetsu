import { notFound } from "next/navigation";
import { FriendAfterPreview } from "./FriendAfterPreview";

// 友達が30問に答え終えた直後の待ち画面 (FriendAfterAnswerLoader) のローカル確認用 (2026-12-02 見本)。
// 終わると答え終えた画面の見本 (/dev/evaluate-sent-preview) へ移る。
// ?name=<名前> で招待した本人の名前、?stay=1 で終わっても移らない。
export default async function FriendAfterPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ name?: string | string[]; stay?: string | string[] }>;
}) {
  if (process.env.NODE_ENV !== "development") notFound();
  const params = await searchParams;
  const name = typeof params.name === "string" ? params.name : "みさき";
  return <FriendAfterPreview ownerName={name || null} stay={params.stay === "1"} />;
}
