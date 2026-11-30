// 結果アップグレードの生成を最後まで動かす入口。Cloudflare Queues の消費側
// (cloudflare/worker.mjs の queue) が、定期実行と同じ鍵 (CRON_SECRET) で呼ぶ。
// 応答を返す前に生成を待つので、呼び出し側が待てる長さ (列の消費側は最長 15 分) で動く。
import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

import { readJsonObject } from "@/lib/api-security";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;
const USER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function authorized(authorization: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || !authorization) return false;
  const actual = Buffer.from(authorization);
  const expected = Buffer.from(`Bearer ${secret}`);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function POST(request: NextRequest) {
  if (!authorized(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
  }
  const body = await readJsonObject(request, 1_000);
  if (!body.ok) return NextResponse.json({ error: body.error }, { status: body.status, headers: NO_STORE });
  const userId = typeof body.value.userId === "string" ? body.value.userId : "";
  if (!USER_ID.test(userId)) {
    return NextResponse.json({ error: "invalid_user" }, { status: 400, headers: NO_STORE });
  }
  const { generateResultUpgradeForUser } = await import("@/lib/result-upgrade/generate");
  const result = await generateResultUpgradeForUser(userId, { force: body.value.force === true });
  // 生成の失敗は result.error に入る (行は failed になり、画面から作り直せる)。列では作り直さない。
  return NextResponse.json(
    { ok: !result.error, skipped: result.skipped ?? null, error: result.error ? "generation_failed" : null },
    { headers: NO_STORE },
  );
}
