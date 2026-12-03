"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { FriendAfterAnswerLoader } from "@/components/friend/FriendAfterAnswerLoader";

// 見本: 友達が30問に答え終えた直後の待ち画面。最後にボタン2つが出て止まる。
//   「理解度の結果を見る」→ 答え終えた画面の見本、「自分も診断する」→ 診断ページ (計測なし)。
export function FriendAfterPreview({ ownerName }: { ownerName: string | null }) {
  const router = useRouter();
  const seeResult = useCallback(() => {
    router.push("/dev/evaluate-sent-preview?score=82");
  }, [router]);
  return (
    <div className="flex min-h-screen flex-col bg-[#FCFCFC]">
      <FriendAfterAnswerLoader
        ownerName={ownerName}
        diagnoseHref="/diagnosis?source=DEVPREVIEW"
        onSeeResult={seeResult}
      />
    </div>
  );
}
