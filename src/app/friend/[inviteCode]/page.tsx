import FriendDiagnosisPage from "@/components/friend/FriendDiagnosisPage";
import { friendWelcomeGroupFor } from "@/lib/friend-welcome-test-server";

export default async function JapaneseFriendPage({
  params,
}: {
  params: Promise<{ inviteCode: string }>;
}) {
  // 「ようこそ」画面を出すかの出し分け (2026-12-02〜)。説明は lib/friend-welcome-test.ts。
  const { inviteCode } = await params;
  return (
    <FriendDiagnosisPage
      params={params}
      locale="ja"
      welcomeGroup={friendWelcomeGroupFor(inviteCode)}
    />
  );
}
