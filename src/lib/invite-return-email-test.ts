import "server-only";

import { INVITE_RETURN_EMAIL_TEST_VERSION, type InviteReturnEmailArm } from "@/lib/invite-return-email-shared";
import { supabaseAdmin } from "@/lib/supabase-server";

// 招待を送って戻った人へのメール登録案内の出し分け（A/B。2026-12-09〜12-13、終了・全員 prompt）。
// 背景: 購入前の人にも、友達の回答が届いたことをメールで知らせたい。
// prompt は登録を案内し、control は案内しない。持ち主ごとに半々に分ける。
// 対象: 日本語の本人結果を開いた未購入者のうち、通知先がまだない人。
// 計測: tako_invite_ui_shown の surface=invite_return_email と step=eligible を分母にして群ごとに比べる。
// 止め方: 環境変数 INVITE_RETURN_EMAIL_TEST=off で全員 control（案内を出さない）。終了後も、戻すためのスイッチとして残す。
//
// 2026-12-13 に終了（本人の判断）: 全員を prompt（案内を出す）にする。12/9 12:59〜12/13 14:34 JST で、対象の人の
//   1人あたり売上は prompt ¥27.2（623人）、control ¥20.1（590人）。完全版の購入は 3.7% と 2.9%（p=0.43）、
//   友達の回答2人以上は 19.1% と 22.9%（p=0.11）。どれも偶然の範囲だが、本人の判断で売上の向きを取った。
//   2人以上の率は全員 prompt にしたあとも見続ける。群の計算はやめ、記録の arm は prompt だけになる。
export { INVITE_RETURN_EMAIL_TEST_VERSION };

export async function inviteReturnEmailArm(ownerToken: string | null | undefined): Promise<InviteReturnEmailArm> {
  if (!ownerToken || process.env.INVITE_RETURN_EMAIL_TEST === "off") return "control";
  return "prompt";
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
