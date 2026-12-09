import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { isSafeOpaqueToken } from "@/lib/api-security";
import { supabaseAdmin } from "@/lib/supabase-server";

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("t");
  function result(status: "ok" | "expired") {
    return NextResponse.redirect(new URL(`/friend-notify-email/verified?s=${status}`, request.url), {
      status: 303,
      headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
    });
  }
  if (!isSafeOpaqueToken(token, 43, 43)) return result("expired");

  const hash = createHash("sha256").update(token).digest("hex");
  const now = new Date().toISOString();
  const { data, error } = await supabaseAdmin.from("friend_notify_emails")
    .update({ verified_at: now })
    .eq("token_hash", hash)
    .is("verified_at", null)
    .gt("expires_at", now)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(`[friend-notify-email] verification failed (${error.code})`);
  if (data) return result("ok");

  // 再クリックや同時クリックでも、確認済みなら有効期限を過ぎていても成功にする。
  const verified = await supabaseAdmin.from("friend_notify_emails")
    .select("id")
    .eq("token_hash", hash)
    .not("verified_at", "is", null)
    .maybeSingle();
  if (verified.error) throw new Error(`[friend-notify-email] lookup failed (${verified.error.code})`);
  return result(verified.data ? "ok" : "expired");
}
