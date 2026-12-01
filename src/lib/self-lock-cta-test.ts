import "server-only";
import { createHash } from "node:crypto";
import type { LockCtaStyle } from "./lock-cta-style";

// 自己診断結果ページの鍵のカードと上部バーの見せ方の出し分け（A/B。2026-12-01〜）。
//
// 背景: 恋愛の続きなどの鍵から宝箱を開いた人は、値札で数秒のうちに閉じる人が多い。鍵のカードの
//   「今すぐロックを解除／今すぐアクセス」（押すとすぐ読めそうに見える）と、宝箱の「プレゼント」→ 値段の間で、
//   気持ちが途切れている。本人の案で、ロックを解除するための特典を受け取る、という気持ちで押してもらう形を試す。
//
// - lock（従来）: 鍵のマーク・「今すぐロックを解除」「ここから先には、〜が書かれています。」「今すぐアクセス」、
//   上部バー「すべての結果のロックを解除」。
// - unlock（折衷型）: 鍵のマークと説明はそのまま、見出し「特典でロックを解除できます」、ボタン「特典を受け取ってアクセス」、
//   上部バー「特典を受け取る」（プレゼントの箱のマーク）。文言は lib/lock-cta-style.ts。押した先の宝箱は同じ。
//
// 対象: 日本語・本人の結果ページ・完全版を買っていない人。それ以外（課金済み・シェア経由・公開の見本・他言語）は lock。
// 群 = sha256(`${VERSION}:${ユーザーID}`) の先頭バイトが奇数なら unlock、偶数なら lock。同じ人はいつも同じ見せ方。
//   ほかの出し分けとは別の文字列で分けるので、互いに独立に半々になる。
// 計測: 新しいイベント名・metadata は足さない。群はユーザーIDから計算し直す。
//   判定は、対象の人（診断した人）を群に分け、宝箱を開けた率・値札→購入・自己診断側の購入率を人単位で比べる。
// 止め方: 環境変数 SELF_LOCK_CTA_TEST=off で全員 lock。
export const SELF_LOCK_CTA_TEST_VERSION = "ja_self_lock_cta_v1_20261201";

export function selfLockCtaArm(userId: string | null | undefined): LockCtaStyle {
  if (!userId || process.env.SELF_LOCK_CTA_TEST === "off") return "lock";
  const digest = createHash("sha256").update(`${SELF_LOCK_CTA_TEST_VERSION}:${userId}`).digest();
  return digest[0] % 2 === 1 ? "unlock" : "lock";
}
