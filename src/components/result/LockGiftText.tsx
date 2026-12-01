// 贈り物の見せ方（lib/lock-cta-style.ts、見本）の鍵のカードの見出しと説明。
// カードの幅が狭いので、言葉の切れ目でだけ折り返すよう inline-block で区切る（「ありま／す」のような折り返しを防ぐ）。
import { lockGiftContent } from "@/lib/lock-cta-style";

export function LockGiftTitle() {
  return (
    <>
      <span className="inline-block">あなたへの</span>
      <span className="inline-block">プレゼントがあります</span>
    </>
  );
}

export function LockGiftBody({ source }: { source: string }) {
  return (
    <>
      <span className="inline-block">{lockGiftContent(source)}を</span>
      <span className="inline-block">ふくむ、</span>
      <span className="inline-block">特典が入っています。</span>
    </>
  );
}

/** 折衷（unlock）の見出し。 */
export function LockUnlockTitle() {
  return (
    <>
      <span className="inline-block">特典で</span>
      <span className="inline-block">ロックを解除できます</span>
    </>
  );
}
