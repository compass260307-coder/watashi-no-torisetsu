import { NextResponse } from "next/server";
import { hasFullAccess, hasPremiumBundleAccess } from "@/lib/entitlements";
import { getResultUpgradeSession } from "@/lib/line-result-upgrade";
import { loadResultUpgradeForUser } from "@/lib/result-upgrade-server";
import { isResultUpgradeReady } from "@/lib/result-upgrade";
import { resultUpgradeSpendBlock } from "@/lib/ai-spend-guard";
import { resultUpgradeSetSalesEnabled } from "@/lib/access-products";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await getResultUpgradeSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const [fullAccess, premium, row] = await Promise.all([
    hasFullAccess(session.id),
    hasPremiumBundleAccess(session.id),
    loadResultUpgradeForUser(session.id),
  ]);
  const lineChannel = new URL(request.url).searchParams.get("channel") === "line";
  // 完全版を買っていない人も、日本語Webのセットを売るときは、答えの有無と購入前かどうかだけ返す。
  if (!fullAccess && (lineChannel || !resultUpgradeSetSalesEnabled())) {
    return NextResponse.json({ state: "locked" }, { status: 403 });
  }
  if (lineChannel && row && row.locale !== "ja") {
    return NextResponse.json({ error: "upgrade locale mismatch" }, { status: 403 });
  }
  if (!row) return NextResponse.json({ ok: true, state: "no_answers", premium });
  if (!premium) {
    return NextResponse.json({ ok: true, state: "unpurchased", premium: false });
  }
  if (isResultUpgradeReady(row)) {
    return NextResponse.json({ ok: true, state: "ready", premium });
  }
  const spendBlock = resultUpgradeSpendBlock(row);
  if (spendBlock) {
    return NextResponse.json({
      ok: true, state: "blocked", premium, attempts: row.attempts,
      code: spendBlock.code, retryAt: spendBlock.retryAt, canRetry: spendBlock.canRetry,
    });
  }
  return NextResponse.json({
    ok: true,
    state: row.state,
    premium,
    attempts: row.attempts,
  });
}
