import FriendDiagnosisPage from "@/components/friend/FriendDiagnosisPage";

export default function JapaneseFriendPage({
  params,
}: {
  params: Promise<{ inviteCode: string }>;
}) {
  // 日本語版はすぐに質問を表示し、回答の保存後に待ち画面を表示する。
  return <FriendDiagnosisPage params={params} locale="ja" />;
}
