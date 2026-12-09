import "server-only";

import { INVITE_RETURN_EMAIL_TEST_VERSION, type InviteReturnEmailArm } from "@/lib/invite-return-email-shared";
import { supabaseAdmin } from "@/lib/supabase-server";

// 招待を送って戻った人へのメール登録案内の出し分け（A/B。2026-12-10〜）。
// 背景: 購入前の人にも、友達の回答が届いたことをメールで知らせたい。
// prompt は登録を案内し、control は案内しない。持ち主ごとに半々に分ける。
// 対象: 日本語の本人結果を開いた未購入者のうち、通知先がまだない人。
// 計測: tako_invite_ui_shown の surface=invite_return_email と step=eligible を分母にして群ごとに比べる。
// 止め方: 環境変数 INVITE_RETURN_EMAIL_TEST=off で全員 control。
export { INVITE_RETURN_EMAIL_TEST_VERSION };

export async function inviteReturnEmailArm(ownerToken: string | null | undefined): Promise<InviteReturnEmailArm> {
  if (!ownerToken || process.env.INVITE_RETURN_EMAIL_TEST === "off") return "control";
  try {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) return "control";
    const data = new TextEncoder().encode(`${INVITE_RETURN_EMAIL_TEST_VERSION}:${ownerToken}`);
    const digest = new Uint8Array(await subtle.digest("SHA-256", data));
    return digest[0] % 2 === 1 ? "prompt" : "control";
  } catch {
    return "control";
  }
}

// 結果ページと登録時に同じ条件で確認する。確認済みの行は存在だけ分かればよい。
export async function readInviteReturnEmailOwner(ownerToken: string) {
  const { data, error } = await supabaseAdmin
    .from("users")
    .select("id, email, friend_notify_emails(id)")
    .eq("owner_token", ownerToken)
    .not("friend_notify_emails.verified_at", "is", null)
    .limit(1, { referencedTable: "friend_notify_emails" })
    .maybeSingle();
  if (error) throw new Error(`[invite-return-email] owner lookup failed (${error.code})`);
  return data && { id: data.id as string, eligible: !data.email && data.friend_notify_emails.length === 0 };
}

export async function inviteReturnEmailPromptProps(ownerToken: string) {
  const [arm, owner] = await Promise.all([
    inviteReturnEmailArm(ownerToken),
    readInviteReturnEmailOwner(ownerToken).catch((error) => {
      console.error("[invite-return-email] eligibility unavailable", error);
      return null;
    }),
  ]);
  return { arm, eligible: owner?.eligible ?? false };
}
