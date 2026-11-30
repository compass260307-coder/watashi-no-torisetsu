import "server-only";

// メールの送り口 (Vercel 用)。Resend で送る。
// Cloudflare 向けビルドでは email-transport.cloudflare.ts に差し替わる (next.config.ts)。
import { sendWithResend, type TransactionalEmail } from "./email-resend";

export type { TransactionalEmail } from "./email-resend";

export function sendTransactionalEmail(message: TransactionalEmail): Promise<boolean> {
  return sendWithResend(message);
}
