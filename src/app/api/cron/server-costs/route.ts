// Vercel の料金 (サーバー費の実額) を直近 10 日分、AI費 (利用の記録 × 単価) を直近 3 日分、
// Claude Console の費用 (AI費の実額、鍵があるときだけ) と Cloudflare の利用料 (鍵があるときだけ) を
// 直近 10 日分、取り直して保存する (1 日 1 回。2026-11-30 から Cloudflare の Cron Triggers)。
import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

import { syncAiConsoleCosts, syncAiCosts } from "@/lib/ai-costs";
import { syncCloudflareCosts, syncVercelCosts } from "@/lib/server-costs";

export const runtime = "nodejs";
export const maxDuration = 120;
export const dynamic = "force-dynamic";

function hasValidCronAuthorization(
  authorization: string | null,
  cronSecret: string,
): boolean {
  if (!authorization) return false;
  const actual = Buffer.from(authorization);
  const expected = Buffer.from(`Bearer ${cronSecret}`);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (
    !cronSecret ||
    !hasValidCronAuthorization(request.headers.get("authorization"), cronSecret)
  ) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }
  const failed = (cause: unknown) => ({
    ok: false,
    window: null,
    saved: null,
    total: { rows: 0 },
    errors: [cause instanceof Error ? cause.message.slice(0, 300) : "unknown"],
  });
  // どれかが失敗しても、ほかは保存する。
  const [report, ai, consoleCosts, cloudflare] = await Promise.all([
    syncVercelCosts({ days: 10 }).catch(failed),
    syncAiCosts({ days: 3 }).catch(failed),
    syncAiConsoleCosts({ days: 10 }).catch(failed),
    syncCloudflareCosts({ days: 10 }).catch(failed),
  ]);
  // Console の鍵を入れていない間は、取り込まないだけで失敗にはしない。
  const consoleSkipped =
    consoleCosts.errors.length === 1 &&
    consoleCosts.errors[0] === "missing_credentials";
  const consoleOk = consoleSkipped || consoleCosts.ok;
  const cloudflareSkipped =
    cloudflare.errors.length === 1 &&
    cloudflare.errors[0] === "missing_credentials";
  const cloudflareOk = cloudflareSkipped || cloudflare.ok;
  if (!cloudflareSkipped && cloudflare.errors.length > 0) {
    console.error("[cron/server-costs] cloudflare errors", cloudflare.errors);
  }
  // Vercel は 2026-12-02 から本番に使っていない。請求を読む鍵を消したあとは、取り込まないだけで失敗にはしない。
  const vercelSkipped =
    report.errors.length === 1 && report.errors[0] === "missing_credentials";
  const vercelOk = vercelSkipped || report.ok;
  const allOk = vercelOk && ai.ok && consoleOk && cloudflareOk;
  if (!consoleSkipped && consoleCosts.errors.length > 0) {
    console.error("[cron/server-costs] console errors", consoleCosts.errors);
  }
  if (!vercelSkipped && report.errors.length > 0) {
    console.error("[cron/server-costs] errors", report.errors);
  }
  if (ai.errors.length > 0) {
    console.error("[cron/server-costs] ai errors", ai.errors);
  }
  // 応答には金額を出さない (ログに残るため)。保存の件数、状態、失敗理由を返す。
  return NextResponse.json(
    {
      ok: allOk,
      cloudflare: cloudflareSkipped
        ? { skipped: true }
        : {
            ok: cloudflare.ok,
            reasons: cloudflare.errors.map((reason) => reason.slice(0, 120)),
            window: cloudflare.window,
            saved: cloudflare.saved,
            rows: cloudflare.total.rows,
            errors: cloudflare.errors.length,
          },
      console: consoleSkipped
        ? { skipped: true }
        : {
            ok: consoleCosts.ok,
            reasons: consoleCosts.errors.map((reason) => reason.slice(0, 120)),
            window: consoleCosts.window,
            saved: consoleCosts.saved,
            rows: consoleCosts.total.rows,
            errors: consoleCosts.errors.length,
          },
      ai: {
        ok: ai.ok,
        reasons: ai.errors.map((reason) => reason.slice(0, 120)),
        window: ai.window,
        saved: ai.saved,
        rows: ai.total.rows,
        errors: ai.errors.length,
      },
      window: report.window,
      saved: report.saved,
      rows: report.total.rows,
      errors: report.errors.length,
      reasons: report.errors.map((reason) => reason.slice(0, 120)),
    },
    {
      status: allOk ? 200 : 500,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
