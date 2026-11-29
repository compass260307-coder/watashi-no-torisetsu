// 社内向け数値画面の「月の推移」: 流入別の友達診断率 (日別)。
// 「属性」と同じ関数を 1 日ずつ呼び、流入の 3 つの組に足して返す。読むだけ。
// 許可リストにある人だけが読める。
import { NextResponse, type NextRequest } from "next/server";

import {
  isValidNumbersDay,
  shiftNumbersDay,
  todayInJst,
} from "@/lib/internal-numbers";
import { isInternalDashboardViewer } from "@/lib/internal-numbers-access";
import {
  demographicsSpanDays,
  type DemographicsCell,
} from "@/lib/internal-numbers-demographics";
import {
  FRIEND_SOURCES_EARLIEST_DAY,
  FRIEND_SOURCES_MAX_DAYS,
  groupFriendSources,
  type FriendSourcesDay,
} from "@/lib/internal-numbers-friend-sources";
import { getSession } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabase-server";

export const maxDuration = 30;

// 同時に数えさせる日数。今日〜7 日前は元の表から数える (1 日分で 0.5〜2.5 秒) ので、
// DB に一度に投げすぎない。それより前の日は控えを読むだけ。
const CONCURRENCY = 4;

const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Robots-Tag": "noindex, nofollow",
} as const;

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: PRIVATE_HEADERS });

type DayResult =
  | { ok: true; day: FriendSourcesDay }
  | { ok: false; day: string; code: string | undefined };

async function readDay(day: string): Promise<DayResult> {
  const { data, error } = await supabaseAdmin.rpc(
    "internal_numbers_demographics",
    { p_from: day, p_to: day, p_locale: "ja" },
  );
  if (error) {
    console.error("[internal-numbers] friend sources failed", {
      day,
      code: error.code,
      message: error.message,
    });
    return { ok: false, day, code: error.code };
  }
  const cells = (data as { cells?: DemographicsCell[] } | null)?.cells ?? [];
  return { ok: true, day: groupFriendSources(day, cells) };
}

export async function GET(request: NextRequest) {
  if (!(await isInternalDashboardViewer(await getSession(request)))) {
    return json({ error: "not_found" }, 404);
  }
  const today = todayInJst();
  const params = request.nextUrl.searchParams;
  const askedFrom = params.get("from");
  const askedTo = params.get("to");
  if (!isValidNumbersDay(askedFrom) || !isValidNumbersDay(askedTo)) {
    return json({ error: "invalid", reason: "day" }, 400);
  }
  // 先の日と、数えられる最初の日より前は出さない。
  const to = askedTo > today ? today : askedTo;
  const from =
    askedFrom < FRIEND_SOURCES_EARLIEST_DAY
      ? FRIEND_SOURCES_EARLIEST_DAY
      : askedFrom;
  if (to < from) return json({ today, days: [], failed: [] });
  const span = demographicsSpanDays(from, to);
  if (span > FRIEND_SOURCES_MAX_DAYS) {
    return json({ error: "invalid", reason: "range" }, 400);
  }

  const days = Array.from({ length: span }, (_, index) =>
    shiftNumbersDay(from, index),
  );
  const results: DayResult[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, days.length) }, async () => {
      while (next < days.length) {
        const day = days[next];
        next += 1;
        results.push(await readDay(day));
      }
    }),
  );

  const counted = results
    .flatMap((result) => (result.ok ? [result.day] : []))
    .sort((a, b) => a.day.localeCompare(b.day));
  const failed = results
    .flatMap((result) => (result.ok ? [] : [result]))
    .sort((a, b) => a.day.localeCompare(b.day));
  // 1 日も数えられなかったときだけ、失敗として返す。
  if (counted.length === 0) {
    // PGRST202: 関数がまだ入っていない (SQL を流す前)。
    const missing = failed.some((result) => result.code === "PGRST202");
    return json(
      {
        error: missing
          ? "friend_sources_not_installed"
          : "friend_sources_unavailable",
      },
      503,
    );
  }
  return json({
    today,
    days: counted,
    failed: failed.map((result) => result.day),
  });
}
