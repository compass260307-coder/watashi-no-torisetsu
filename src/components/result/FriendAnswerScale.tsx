"use client";

import { LikertScale } from "@/components/diagnosis/LikertScale";
import type { AnswerValue } from "@/lib/types";

// 友達が答えたときの入力欄 (LikertScale) を、押せない表示専用で出す。
// value を渡さないと、どれも選ばれていない (答えを伏せた) 状態になる。
export function FriendAnswerScale({
  value,
  label,
  leftLabel,
  rightLabel,
}: {
  value?: AnswerValue;
  label: string;
  leftLabel: string;
  rightLabel: string;
}) {
  return (
    <div role="img" aria-label={label}>
      <div aria-hidden="true" inert className="pointer-events-none select-none">
        <LikertScale value={value} onChange={() => {}} leftLabel={leftLabel} rightLabel={rightLabel} />
      </div>
    </div>
  );
}
