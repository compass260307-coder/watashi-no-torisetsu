"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { FriendAfterAnswerLoader } from "@/components/friend/FriendAfterAnswerLoader";

// 見本: 友達が30問に答え終えた直後の待ち画面 → 終わったら答え終えた画面の見本へ移る。
export function FriendAfterPreview({
  ownerName,
  stay,
}: {
  ownerName: string | null;
  // true なら終わっても移らない (撮影用)。
  stay: boolean;
}) {
  const router = useRouter();
  const done = useCallback(() => {
    if (!stay) router.push("/dev/evaluate-sent-preview?score=82");
  }, [router, stay]);
  return (
    <div className="flex min-h-screen flex-col bg-[#FCFCFC]">
      <FriendAfterAnswerLoader ownerName={ownerName} onDone={done} />
    </div>
  );
}
