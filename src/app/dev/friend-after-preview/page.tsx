import { notFound } from "next/navigation";
import { FriendAfterPreview } from "./FriendAfterPreview";

// 友達が30問に答え終えた直後の待ち画面 (FriendAfterAnswerLoader) のローカル確認用 (v2: 2026-12-03)。
// 3枚のあと、ボタン2つ (自分も診断する / 理解度の結果を見る) が出て止まる。
// ?name=<名前> で招待した本人の名前。
export default async function FriendAfterPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ name?: string | string[] }>;
}) {
  if (process.env.NODE_ENV !== "development") notFound();
  const params = await searchParams;
  const name = typeof params.name === "string" ? params.name : "みさき";
  return <FriendAfterPreview ownerName={name || null} />;
}
