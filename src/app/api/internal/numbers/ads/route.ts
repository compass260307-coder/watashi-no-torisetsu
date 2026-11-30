// 社内向け数値画面の「広告」。X 広告の数字とサイトの診断・購入を、日 × アカウントでつないで返す。
// 読むだけ。許可リストのログイン、または読み取り専用の鍵 (Authorization: Bearer) で読める。
import { NextResponse, type NextRequest } from "next/server";

import {
  isValidNumbersDay,
  shiftNumbersDay,
  todayInJst,
} from "@/lib/internal-numbers";
import { canReadInternalNumbers } from "@/lib/internal-numbers-access";
import { ADS_EARLIEST_DAY, ADS_MAX_DAYS } from "@/lib/internal-numbers-ads";
import { AdsReadError, readAds } from "@/lib/internal-numbers-ads-server";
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
  const today = todayInJst();
  const params = request.nextUrl.searchParams;
  // 指定が無ければ、今日までの 3 日間。
  const askedTo = params.get("to") ?? today;
  const askedFrom = params.get("from") ?? shiftNumbersDay(askedTo, -2);
  if (!isValidNumbersDay(askedFrom) || !isValidNumbersDay(askedTo)) {
    return json({ error: "invalid", reason: "day" }, 400);
  }
  const to = askedTo > today ? today : askedTo;
  const from = askedFrom < ADS_EARLIEST_DAY ? ADS_EARLIEST_DAY : askedFrom;
  if (to < from) return json({ from, to, today, rows: [], unmatched: [] });
  if (shiftNumbersDay(from, ADS_MAX_DAYS - 1) < to) {
    return json({ error: "invalid", reason: "range" }, 400);
  }

  try {
    return json(await readAds(from, to, today));
  } catch (error) {
    const code = error instanceof AdsReadError ? error.code : "unknown";
    console.error("[internal-numbers] ads failed", { code });
    // PGRST205 / 42P01: 表がまだ無い (SQL を流す前)。
    const notInstalled = /PGRST205|42P01|PGRST202/.test(code);
    return json({ error: notInstalled ? "ads_not_installed" : "ads_unavailable" }, 503);
  }
}
