import "server-only";

import { Resend } from "resend";

// Resend で 1 通送る。email-transport.ts (Vercel 向けのビルドと手元の開発) で使う。本番 (Cloudflare) は使わない。
// 鍵 (RESEND_API_KEY) が無い・送れなかったときは false を返し、例外は投げない。

export interface TransactionalEmail {
  /** 表示名とアドレス。受信側では「表示名 <アドレス>」と出る。 */
  from: { name: string; email: string };
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export async function sendWithResend(message: TransactionalEmail): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn("[email] RESEND_API_KEY not configured; skipping send");
    return false;
  }
  try {
    const result = await new Resend(apiKey).emails.send({
      from: `${message.from.name} <${message.from.email}>`,
      to: message.to,
      subject: message.subject,
      html: message.html,
      ...(message.text ? { text: message.text } : {}),
    });
    if (result.error) {
      console.error("[email] resend send failed", { name: result.error.name });
      return false;
    }
    return true;
  } catch (error) {
    console.error("[email] resend send threw", {
      message: error instanceof Error ? error.message.slice(0, 200) : "unknown",
    });
    return false;
  }
}
