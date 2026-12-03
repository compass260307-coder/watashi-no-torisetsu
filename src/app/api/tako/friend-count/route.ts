// 友達診断ページ (/tako/[token]) を開いたままでも、新しい友達の回答に気づけるようにするための
// 「回答の件数だけ」を返す問い合わせ (components/result/TakoLiveAnswers.tsx から呼ぶ)。
// 2026-12-03 から、自己診断の結果ページを開いている間の見張り
// (components/result/TakoAnswerWatchOnResult.tsx、surface=me) からも呼ぶ。
//
// - owner_token は推測できない本人の鍵 (/api/checkout/full-access-status と同じ受け取り方)。
// - 返すのは件数だけ。名前・回答の中身は返さない (中身はページの描き直しで受け取る)。
// - known (ページが表示している件数) より増えていたときだけ、件数をログに残す (鍵は残さない)。
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-server";

export const runtime = "nodejs";
const noStore = { headers: { "Cache-Control": "private, no-store" } };

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("owner_token")?.trim();
  if (!token || token.length > 200) {
    return NextResponse.json({ error: "owner_token required" }, { ...noStore, status: 400 });
  }

  const { data: user, error: userError } = await supabaseAdmin
    .from("users")
    .select("id")
    .eq("owner_token", token)
    .maybeSingle();
  if (userError) {
    console.error("[tako-friend-count] user lookup failed");
    return NextResponse.json({ error: "temporarily unavailable" }, { ...noStore, status: 503 });
  }
  if (!user) {
    return NextResponse.json({ error: "not found" }, { ...noStore, status: 404 });
  }

  const { count, error: countError } = await supabaseAdmin
    .from("friend_perceptions")
    .select("id", { count: "exact", head: true })
    .eq("target_user_id", user.id as string);
  if (countError || count === null) {
    console.error("[tako-friend-count] count failed");
    return NextResponse.json({ error: "temporarily unavailable" }, { ...noStore, status: 503 });
  }

  const known = Number(request.nextUrl.searchParams.get("known"));
  if (Number.isInteger(known) && known >= 0 && count > known) {
    // surface: どのページから確かめたか (me = 自己診断の結果ページ、2026-12-03〜。省略は友達診断ページ)。
    const surface = request.nextUrl.searchParams.get("surface") === "me" ? "me" : "tako";
    console.info("[tako-friend-count] new friend answer while page open", { known, count, surface });
  }

  return NextResponse.json({ count }, noStore);
}
