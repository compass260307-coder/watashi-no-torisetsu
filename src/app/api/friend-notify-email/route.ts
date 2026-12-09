import { createHash, randomBytes } from "node:crypto";
import { consumeRateLimit, isSafeOpaqueToken, readJsonObject } from "@/lib/api-security";
import { sendFriendNotifyConfirmEmail } from "@/lib/email";
import { isValidFriendNotifyEmail } from "@/lib/invite-return-email-shared";
import { readInviteReturnEmailOwner } from "@/lib/invite-return-email-test";
import { checkOrigin } from "@/lib/origin-check";
import { resolveSiteUrl } from "@/lib/site-url";
import { supabaseAdmin } from "@/lib/supabase-server";

export async function POST(request: Request) {
  if (!checkOrigin(request).ok) return Response.json({ error: "forbidden_origin" }, { status: 403 });
  const body = await readJsonObject(request, 4096);
  if (!body.ok) return Response.json({ error: body.error }, { status: body.status });
  const { ownerToken, email: rawEmail } = body.value;
  if (!isSafeOpaqueToken(ownerToken)) {
    return Response.json({ error: "invalid_owner_token" }, { status: 400 });
  }
  const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
  if (!isValidFriendNotifyEmail(email)) {
    return Response.json({ error: "invalid_email" }, { status: 400 });
  }

  const ipLimit = await consumeRateLimit(request, {
    scope: "friend-notify-email-ip", limit: 10, windowSeconds: 3600,
  });
  if (!ipLimit.enforced) return Response.json({ error: "unavailable" }, { status: 503 });
  if (!ipLimit.allowed) return Response.json({ error: "rate_limited" }, { status: 429 });

  const owner = await readInviteReturnEmailOwner(ownerToken);
  if (!owner) return Response.json({ error: "not_found" }, { status: 404 });
  const userLimit = await consumeRateLimit(request, {
    scope: "friend-notify-email-user", identifier: owner.id, limit: 3, windowSeconds: 3600,
  });
  if (!userLimit.enforced) return Response.json({ error: "unavailable" }, { status: 503 });
  if (!userLimit.allowed) return Response.json({ error: "rate_limited" }, { status: 429 });
  if (!owner.eligible) return Response.json({ ok: true, already: true });

  const token = randomBytes(32).toString("base64url");
  const { error } = await supabaseAdmin.from("friend_notify_emails").insert({
    user_id: owner.id,
    email,
    token_hash: createHash("sha256").update(token).digest("hex"),
    expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  });
  if (error) {
    console.error("[friend-notify-email] insert failed", error.code);
    return Response.json({ error: "save_failed" }, { status: 500 });
  }
  const confirmUrl = `${resolveSiteUrl()}/api/friend-notify-email/verify?t=${token}`;
  const sent = await sendFriendNotifyConfirmEmail({ to: email, confirmUrl });
  if (!sent) return Response.json({ error: "send_failed" }, { status: 502 });
  return Response.json({ ok: true });
}
