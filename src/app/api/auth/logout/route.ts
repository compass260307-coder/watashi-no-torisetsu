// ログアウト API
//
// POST /api/auth/logout
//
// この端末の session Cookie だけを消す。session_token は DB に残すので、同じアカウントに
// 入っているほかの端末はそのまま使える (ログアウトは端末ごとに行う)。
//
// 端末側の診断データ (localStorage) は、呼び出した画面が resetLocalData で消す。
// CSRF 対策は Origin チェック (よそのサイトから勝手にログアウトさせられない)。

import { NextRequest, NextResponse } from "next/server";
import { checkOrigin } from "@/lib/origin-check";
import { signOutSession } from "@/lib/session";

export const runtime = "nodejs";

const noStore = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  if (!checkOrigin(request).ok) {
    return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  }
  try {
    await signOutSession();
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch (err) {
    // 画面側はエラーを出して、もう一度押せるようにする。
    console.error("[auth/logout] sign out error:", err);
    return NextResponse.json({ error: "Sign-out failed" }, { status: 500, headers: noStore });
  }
}
