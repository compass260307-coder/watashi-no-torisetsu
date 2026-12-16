// 社内向け管理画面 (/internal/numbers/utm) の UTM リンク管理 API。
// 許可リストにあるアカウントだけが読み書きできる。
import { NextResponse, type NextRequest } from "next/server";

import { isInternalDashboardViewer } from "@/lib/internal-numbers-access";
import {
  normalizeUtmBasePath,
  validateUtmLinkInput,
  type UtmLinkInput,
  type UtmLinkRecord,
  type UtmLinkStatus,
  type UtmLinkType,
} from "@/lib/internal-utm";
import { getSession } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabase-server";

export const maxDuration = 30;

const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Robots-Tag": "noindex, nofollow",
} as const;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: PRIVATE_HEADERS });

interface DbUtmRow {
  id: string;
  label: string;
  link_type: UtmLinkType;
  base_path: string;
  liff_id: string | null;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string | null;
  note: string | null;
  status: UtmLinkStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

function toRecord(row: DbUtmRow): UtmLinkRecord {
  return {
    id: row.id,
    label: row.label,
    linkType: row.link_type,
    basePath: row.base_path,
    liffId: row.liff_id,
    utmSource: row.utm_source,
    utmMedium: row.utm_medium,
    utmCampaign: row.utm_campaign,
    utmContent: row.utm_content,
    note: row.note,
    status: row.status,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    Boolean(error.message?.includes("internal_utm_links"))
  );
}

async function authorizeUser(request: NextRequest) {
  const user = await getSession(request);
  if (!(await isInternalDashboardViewer(user))) return null;
  return user;
}

export async function GET(request: NextRequest) {
  const user = await authorizeUser(request);
  if (!user) return json({ error: "not_found" }, 404);

  const { data, error } = await supabaseAdmin
    .from("internal_utm_links")
    .select(
      "id, label, link_type, base_path, liff_id, utm_source, utm_medium, utm_campaign, utm_content, note, status, created_by, created_at, updated_at",
    )
    .eq("link_type", "web")
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) {
    if (isMissingTableError(error)) {
      return json({ ready: false, links: [] });
    }
    console.error("[internal-utm] list failed", {
      code: error.code,
      message: error.message,
    });
    return json({ error: "load_failed" }, 503);
  }

  return json({
    ready: true,
    links: ((data ?? []) as DbUtmRow[]).map(toRecord),
  });
}

export async function POST(request: NextRequest) {
  const user = await authorizeUser(request);
  if (!user) return json({ error: "not_found" }, 404);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid", reason: "JSONの形式が正しくありません。" }, 400);
  }

  // 単体登録・スターター一括登録の両方に対応
  const items: Partial<UtmLinkInput>[] = Array.isArray(
    (body as { items?: unknown })?.items,
  )
    ? ((body as { items: Partial<UtmLinkInput>[] }).items)
    : [body as Partial<UtmLinkInput>];

  if (items.length === 0 || items.length > 30) {
    return json(
      { error: "invalid", reason: "一度に登録できるのは1〜30件です。" },
      400,
    );
  }

  const rows = [];
  for (const item of items) {
    const err = validateUtmLinkInput(item);
    if (err) return json({ error: "invalid", reason: err }, 400);
    rows.push({
      label: item.label!.trim(),
      link_type: "web",
      base_path: normalizeUtmBasePath(item.basePath ?? "/"),
      liff_id: null,
      utm_source: item.utmSource!.trim(),
      utm_medium: item.utmMedium!.trim(),
      utm_campaign: item.utmCampaign!.trim(),
      utm_content: item.utmContent?.trim() || null,
      note: item.note?.trim() || null,
      status: item.status ?? "active",
      created_by: user.email ?? user.id ?? null,
    });
  }

  const { data, error } = await supabaseAdmin
    .from("internal_utm_links")
    .insert(rows)
    .select(
      "id, label, link_type, base_path, liff_id, utm_source, utm_medium, utm_campaign, utm_content, note, status, created_by, created_at, updated_at",
    );

  if (error) {
    if (isMissingTableError(error)) {
      return json({ error: "table_not_ready" }, 503);
    }
    console.error("[internal-utm] insert failed", {
      code: error.code,
      message: error.message,
    });
    return json({ error: "save_failed" }, 503);
  }

  const created = ((data ?? []) as DbUtmRow[]).map(toRecord);
  return json({ links: created, link: created[0] ?? null }, 201);
}

export async function PATCH(request: NextRequest) {
  const user = await authorizeUser(request);
  if (!user) return json({ error: "not_found" }, 404);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: "invalid", reason: "JSONの形式が正しくありません。" }, 400);
  }

  const id = typeof body.id === "string" ? body.id.trim() : "";
  if (!UUID_RE.test(id)) {
    return json({ error: "invalid", reason: "対象IDが不正です。" }, 400);
  }

  // ステータスのみの簡易更新か、フル編集かを判定
  const isStatusOnly =
    Object.keys(body).every((k) => k === "id" || k === "status") &&
    typeof body.status === "string";

  let updatePayload: Record<string, unknown>;
  if (isStatusOnly) {
    const status = body.status;
    if (status !== "active" && status !== "paused" && status !== "archived") {
      return json({ error: "invalid", reason: "ステータスが不正です。" }, 400);
    }
    updatePayload = { status, updated_at: new Date().toISOString() };
  } else {
    const input = body as Partial<UtmLinkInput>;
    const err = validateUtmLinkInput(input);
    if (err) return json({ error: "invalid", reason: err }, 400);
    updatePayload = {
      label: input.label!.trim(),
      link_type: "web",
      base_path: normalizeUtmBasePath(input.basePath ?? "/"),
      liff_id: null,
      utm_source: input.utmSource!.trim(),
      utm_medium: input.utmMedium!.trim(),
      utm_campaign: input.utmCampaign!.trim(),
      utm_content: input.utmContent?.trim() || null,
      note: input.note?.trim() || null,
      status: input.status ?? "active",
      updated_at: new Date().toISOString(),
    };
  }

  const { data, error } = await supabaseAdmin
    .from("internal_utm_links")
    .update(updatePayload)
    .eq("link_type", "web")
    .eq("id", id)
    .select(
      "id, label, link_type, base_path, liff_id, utm_source, utm_medium, utm_campaign, utm_content, note, status, created_by, created_at, updated_at",
    )
    .maybeSingle();

  if (error) {
    if (isMissingTableError(error)) {
      return json({ error: "table_not_ready" }, 503);
    }
    console.error("[internal-utm] update failed", {
      code: error.code,
      message: error.message,
    });
    return json({ error: "save_failed" }, 503);
  }

  if (!data) {
    return json({ error: "not_found" }, 404);
  }

  return json({ link: toRecord(data as DbUtmRow) });
}

export async function DELETE(request: NextRequest) {
  const user = await authorizeUser(request);
  if (!user) return json({ error: "not_found" }, 404);

  const id = request.nextUrl.searchParams.get("id")?.trim() ?? "";
  if (!UUID_RE.test(id)) {
    return json({ error: "invalid", reason: "対象IDが不正です。" }, 400);
  }

  const { error } = await supabaseAdmin
    .from("internal_utm_links")
    .delete()
    .eq("link_type", "web")
    .eq("id", id);

  if (error) {
    if (isMissingTableError(error)) {
      return json({ error: "table_not_ready" }, 503);
    }
    console.error("[internal-utm] delete failed", {
      code: error.code,
      message: error.message,
    });
    return json({ error: "delete_failed" }, 503);
  }

  return json({ ok: true });
}
