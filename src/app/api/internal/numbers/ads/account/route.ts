// 社内向け数値画面「広告」のアカウント詳細。アカウント 1 つの日別の行と、日本時間の 日 × 時間 の升目
// (X の広告費・表示・クリック と、サイトで数えた診断・購入) を返す。読むだけ。
// 許可リストのログイン、または読み取り専用の鍵 (Authorization: Bearer) で読める。
//   GET ?id=<広告アカウントID>&from=YYYY-MM-DD&to=YYYY-MM-DD (14 日まで)
import { NextResponse, type NextRequest } from "next/server";

import {
  isValidNumbersDay,
  shiftNumbersDay,
  todayInJst,
} from "@/lib/internal-numbers";
import { canReadInternalNumbers } from "@/lib/internal-numbers-access";
import { ADS_EARLIEST_DAY, ADS_MAX_DAYS } from "@/lib/internal-numbers-ads";
import { AdsReadError, readAdsAccount } from "@/lib/internal-numbers-ads-server";
import { getSession } from "@/lib/session";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Robots-Tag": "noindex, nofollow",
} as const;

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: PRIVATE_HEADERS });

export async function GET(request: NextRequest) {
  if (!(await canReadInternalNumbers(request, await getSession(request)))) {
    return json({ error: "not_found" }, 404);
  }
  const params = request.nextUrl.searchParams;
  const id = params.get("id") ?? "";
  if (!/^[a-z0-9]{1,32}$/.test(id)) return json({ error: "invalid", reason: "id" }, 400);

  const today = todayInJst();
  // 指定が無ければ、今日までの 7 日間。
  const askedTo = params.get("to") ?? today;
  const askedFrom = params.get("from") ?? shiftNumbersDay(askedTo, -6);
  if (!isValidNumbersDay(askedFrom) || !isValidNumbersDay(askedTo)) {
    return json({ error: "invalid", reason: "day" }, 400);
  }
  const to = askedTo > today ? today : askedTo;
  const from = askedFrom < ADS_EARLIEST_DAY ? ADS_EARLIEST_DAY : askedFrom;
  if (to < from || shiftNumbersDay(from, ADS_MAX_DAYS - 1) < to) {
    return json({ error: "invalid", reason: "range" }, 400);
  }

  try {
    const payload = await readAdsAccount(id, from, to, today);
    if (!payload) return json({ error: "unknown_account" }, 404);
    return json(payload);
  } catch (error) {
    const code = error instanceof AdsReadError ? error.code : "unknown";
    console.error("[internal-numbers] ads account failed", { code });
    const notInstalled = /PGRST205|42P01|PGRST202/.test(code);
    return json({ error: notInstalled ? "ads_not_installed" : "ads_unavailable" }, 503);
  }
}
