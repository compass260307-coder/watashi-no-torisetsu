import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";

import { sendWithResend, type TransactionalEmail } from "./email-resend";

// メールの送り口 (Cloudflare Workers 用)。email-transport.ts の Cloudflare 版。
//
// EMAIL_PROVIDER が "cloudflare" のときだけ、Cloudflare のメール送信 (Worker の send_email
// 束縛 EMAIL) で送る。送れなかったときは、同じ内容を Resend で送り直す (移行の間、届かない
// メールを出さないため)。それ以外のときは、これまでどおり Resend で送る。
// 送信元のドメインは、Cloudflare の Email Sending に登録してある必要がある
// (docs/CLOUDFLARE_WORKERS.md)。

export type { TransactionalEmail } from "./email-resend";

interface SendEmailBinding {
  send(message: {
    from: { email: string; name: string };
    to: string;
    subject: string;
    html: string;
    text?: string;
  }): Promise<{ messageId?: string }>;
}

function emailBinding(): SendEmailBinding | null {
  const env = getCloudflareContext().env as unknown as {
    EMAIL?: SendEmailBinding;
    EMAIL_PROVIDER?: string;
  };
  if (env.EMAIL_PROVIDER?.trim() !== "cloudflare") return null;
  return env.EMAIL ?? null;
}

export async function sendTransactionalEmail(message: TransactionalEmail): Promise<boolean> {
  const binding = emailBinding();
  if (binding) {
    try {
      await binding.send({
        from: { email: message.from.email, name: message.from.name },
        to: message.to,
        subject: message.subject,
        html: message.html,
        ...(message.text ? { text: message.text } : {}),
      });
      return true;
    } catch (error) {
      // 宛先やアドレスは残さない。理由 (E_ で始まる符号など) だけ。
      console.error("[email] cloudflare send failed; falling back to resend", {
        message: error instanceof Error ? error.message.slice(0, 200) : "unknown",
      });
    }
  }
  return sendWithResend(message);
}
