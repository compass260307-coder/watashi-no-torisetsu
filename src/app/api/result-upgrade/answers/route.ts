import { NextResponse } from "next/server";
import { consumeRateLimit, readJsonObject } from "@/lib/api-security";
import { hasFullAccess } from "@/lib/entitlements";
import { resultUpgradeSetSalesEnabled } from "@/lib/access-products";
import { checkOrigin } from "@/lib/origin-check";
import {
  LEGACY_RESULT_UPGRADE_ANSWER_COUNT,
  LINE_RESULT_UPGRADE_ANSWER_MAX_LENGTH,
  normalizeResultUpgradeAnswers,
  type ResultUpgradeRow,
} from "@/lib/result-upgrade";
import {
  isMissingResultUpgradeTable,
  resolveResultUpgradeBase,
} from "@/lib/result-upgrade-server";
import { getResultUpgradeSession } from "@/lib/line-result-upgrade";
import { supabaseAdmin } from "@/lib/supabase-server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const originCheck = checkOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.error }, { status: 403 });
  }
  const session = await getResultUpgradeSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const lineChannel = new URL(request.url).searchParams.get("channel") === "line";
  // 完全版を買っていない人も、日本語Webのセット（完全版＋結果アップグレード）を売るときは7問を保存できる（下で日本語だけに絞る）。
  const fullAccess = await hasFullAccess(session.id);
  const setBuyer = !fullAccess && !lineChannel && resultUpgradeSetSalesEnabled();
  if (!fullAccess && !setBuyer) {
    return NextResponse.json({ error: "full access required" }, { status: 403 });
  }
  const rateLimit = await consumeRateLimit(request, {
    scope: "result-upgrade-answers",
    identifier: session.id,
    limit: 20,
    windowSeconds: 3600,
  });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      {
        status: 429,
        headers: rateLimit.retryAfterSeconds
          ? { "Retry-After": String(rateLimit.retryAfterSeconds) }
          : undefined,
      },
    );
  }
  const body = await readJsonObject(request, 12_000);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }
  // The URL token identifies the result being edited; it never replaces login.
  // Reject a session switched in another tab rather than saving to that account.
  if (body.value.ownerToken !== undefined && body.value.ownerToken !== session.owner_token) {
    return NextResponse.json({ error: "result owner mismatch" }, { status: 403 });
  }
  const locale = body.value.locale ?? "ja";
  if (locale !== "ja" && locale !== "ko") {
    return NextResponse.json({ error: "invalid locale" }, { status: 400 });
  }
  if (setBuyer && locale !== "ja") {
    return NextResponse.json({ error: "full access required" }, { status: 403 });
  }
  const lineFlow = new URL(request.url).searchParams.get("channel") === "line";
  if (lineFlow && locale !== "ja") {
    return NextResponse.json({ error: "line_channel_required" }, { status: 403 });
  }
  // 7問は日本語Webだけ。LINEと韓国語は従来の5問だけを受け付ける。
  const answers = lineFlow || locale === "ko"
    ? normalizeResultUpgradeAnswers(body.value.answers, [LEGACY_RESULT_UPGRADE_ANSWER_COUNT])
    : normalizeResultUpgradeAnswers(body.value.answers);
  if (!answers || (lineFlow && answers.some(answer => answer.length > LINE_RESULT_UPGRADE_ANSWER_MAX_LENGTH))) {
    return NextResponse.json({ error: "invalid answers" }, { status: 400 });
  }

  const { data: existing, error: existingError } = await supabaseAdmin
    .from("result_upgrades")
    .select("state, locale")
    .eq("user_id", session.id)
    .maybeSingle();
  if (isMissingResultUpgradeTable(existingError)) {
    return NextResponse.json(
      { error: "result upgrade database is not ready" },
      { status: 503 },
    );
  }
  if (existingError) {
    return NextResponse.json({ error: "load failed" }, { status: 500 });
  }
  if (lineFlow && existing && existing.locale !== "ja") {
    return NextResponse.json({ error: "upgrade locale mismatch" }, { status: 409 });
  }
  if ((existing as Pick<ResultUpgradeRow, "state"> | null)?.state === "ready") {
    return NextResponse.json({ error: "already generated" }, { status: 409 });
  }

  const base = await resolveResultUpgradeBase(session.id);
  const now = new Date().toISOString();
  const { error } = await supabaseAdmin.from("result_upgrades").upsert(
    {
      user_id: session.id,
      locale,
      answers,
      source_type_id: base.sourceTypeId,
      source_character_path: base.sourceCharacterPath,
      state: "answers_ready",
      personalized_type_name: null,
      personalized_intro: null,
      reading: null,
      character_storage_path: null,
      text_model: null,
      image_model: null,
      attempts: 0,
      generation_started_at: null,
      generated_at: null,
      last_error: null,
      updated_at: now,
    },
    { onConflict: "user_id" },
  );
  if (error) {
    console.error("[/api/result-upgrade/answers] save failed:", error);
    return NextResponse.json({ error: "save failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, state: "answers_ready" });
}
