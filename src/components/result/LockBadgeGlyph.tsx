// 鍵のカードの上の丸いバッジのマーク。lock は鍵、gift はプレゼントの箱（上部バーの「特典を受け取る」と同じ形）。
import type { LockCtaStyle } from "@/lib/lock-cta-style";

export function LockBadgeGlyph({ style = "lock", size = 14 }: { style?: LockCtaStyle; size?: number }) {
  if (style === "gift") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3.5" y="9" width="17" height="4" rx="1" />
        <path d="M5 13v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7" />
        <path d="M12 9v12" />
        <path d="M12 9c-1.5-3.5-5.5-3.5-5.5-1S9.5 9 12 9Zm0 0c1.5-3.5 5.5-3.5 5.5-1S14.5 9 12 9Z" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="10" width="16" height="11" rx="2.5" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  );
}
