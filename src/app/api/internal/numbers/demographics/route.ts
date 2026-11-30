// 社内向け数値画面の「属性」。期間内に診断した人を、年代 × 性別 × 流入 × キャンペーンの
// 升目で返す (足し直しは画面側)。読むだけ。許可リストにある人だけが読める。
import { NextResponse, type NextRequest } from "next/server";

import {
  isValidNumbersDay,
  shiftNumbersDay,
  todayInJst,
} from "@/lib/internal-numbers";
import { canReadInternalNumbers } from "@/lib/internal-numbers-access";
import {
  DEMOGRAPHICS_EARLIEST_DAY,
  DEMOGRAPHICS_MAX_DAYS,
  demographicsSpanDays,
} from "@/lib/internal-numbers-demographics";
import { getSession } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabase-server";

export const maxDuration = 30;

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
  // 指定が無ければ、今日までの 7 日間。
  const askedTo = params.get("to") ?? today;
  const askedFrom = params.get("from") ?? shiftNumbersDay(askedTo, -6);
  if (!isValidNumbersDay(askedFrom) || !isValidNumbersDay(askedTo)) {
    return json({ error: "invalid", reason: "day" }, 400);
  }
  // 先の日と、年代・性別を保存し始める前の日は数えない。
  const to = askedTo > today ? today : askedTo;
  const from =
    askedFrom < DEMOGRAPHICS_EARLIEST_DAY
      ? DEMOGRAPHICS_EARLIEST_DAY
      : askedFrom;
  if (to < from) return json({ from, to, today, cells: [] });
  if (demographicsSpanDays(from, to) > DEMOGRAPHICS_MAX_DAYS) {
    return json({ error: "invalid", reason: "range" }, 400);
  }

  const { data, error } = await supabaseAdmin.rpc(
    "internal_numbers_demographics",
    { p_from: from, p_to: to, p_locale: "ja" },
  );
  if (error) {
    console.error("[internal-numbers] demographics failed", {
      code: error.code,
      message: error.message,
    });
    // PGRST202: 関数がまだ入っていない (SQL を流す前)。
    return json(
      {
        error:
          error.code === "PGRST202"
            ? "demographics_not_installed"
            : "demographics_unavailable",
      },
      503,
    );
  }
  return json({ ...(data as Record<string, unknown>), today });
}
