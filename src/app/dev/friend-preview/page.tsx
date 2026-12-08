import { notFound } from "next/navigation";
import { FriendDiagnosisPreview } from "@/components/friend/FriendDiagnosisPage";

// /friend/[inviteCode] の質問画面を、実在コード・DB書き込み・イベント計測なしで
// ローカル確認するためのプレビュー。?locale=ko で韓国語版へ切り替えられる。
// 質問から始まり、日本語版だけ回答後に待ち画面を表示する。
export default async function FriendPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{
    locale?: string | string[];
  }>;
}) {
  if (process.env.NODE_ENV !== "development") notFound();

  const params = await searchParams;
  const locale = params.locale === "ko" ? "ko" : "ja";

  return <FriendDiagnosisPreview locale={locale} />;
}
