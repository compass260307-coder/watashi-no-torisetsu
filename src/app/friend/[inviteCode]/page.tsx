import FriendDiagnosisPage from "@/components/friend/FriendDiagnosisPage";
import { friendAfterSlidesGroupFor } from "@/lib/friend-after-slides-test-server";
import { friendWelcomeGroupFor } from "@/lib/friend-welcome-test-server";

export default async function JapaneseFriendPage({
  params,
}: {
  params: Promise<{ inviteCode: string }>;
}) {
  // 出し分け (2026-12-02〜):
  //   - 質問の前の「ようこそ」画面を出すか (lib/friend-welcome-test.ts。同日夜に終了し、全員出さない)
  //   - 答え終えたあとの待ち画面を出すか (lib/friend-after-slides-test.ts)
  const { inviteCode } = await params;
  return (
    <FriendDiagnosisPage
      params={params}
      locale="ja"
      welcomeGroup={friendWelcomeGroupFor(inviteCode)}
      afterSlidesGroup={friendAfterSlidesGroupFor(inviteCode)}
    />
  );
}
