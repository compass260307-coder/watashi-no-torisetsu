// プレミアム化 v3 Day 6: マジックリンク検証 API
//
// GET /api/auth/verify-magic-link?token=xxx
//
// 動作:
//   1. token を magic_links から検索: used_at IS NULL AND expires_at > now()
//   2. 該当なし → /auth/error?reason=invalid_or_expired にリダイレクト
//   3. 該当あり:
//      - magic_links.used_at = now() に UPDATE (単発消費)
//      - users.email_verified_at が NULL なら now() を SET
//      - Cookie set。以前からメール確認済みの行は signInSession (既存の session_token を
//        使い回し、他の端末のログインは残す)。初めて確認が済んだ行は rotateSession
//      - /zukan-mine に 302 リダイレクト
//        (/me/[token] は Day 9 で実装、それまで /zukan-mine が永続アクセス点)
//
// 注: GET だが副作用 (used_at UPDATE) あり。token 自体が機密 = 知らない第三者が
// 任意の URL を踏ませても token を持っていないと意味がない、という前提に依存。
// CSRF 対策は token のエントロピー (240 bit) + 1 時間期限 + 単発消費で代替。

import { NextRequest, NextResponse } from "next/server";
import { requestOrigin } from "@/lib/request-origin";
import { supabaseAdmin } from "@/lib/supabase-server";
import { signInSession, rotateSession, getSession } from "@/lib/session";
import { loginKeepsOtherDevices } from "@/lib/session-login-token";
import { isUndiagnosedPlaceholderUser } from "@/lib/placeholder-user";

export const runtime = "nodejs";

type AuthLocale = "ja" | "ko" | "en" | "id";

function localeOf(request: NextRequest): AuthLocale {
  const locale = request.nextUrl.searchParams.get("locale");
  return locale === "ko"
    ? "ko"
    : locale === "en"
      ? "en"
      : locale === "id"
        ? "id"
        : "ja";
}

function errorRedirect(request: NextRequest, reason: string): NextResponse {
  // Preserve the incoming host, including 127.0.0.1 during local OAuth.
  const locale = localeOf(request);
  const url = new URL(
    locale === "ja" ? "/auth/error" : `/${locale}/auth/error`,
    requestOrigin(request),
  );
  url.searchParams.set("reason", reason);
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const locale = localeOf(request);
  const token = request.nextUrl.searchParams.get("token");
  if (!token) {
    return errorRedirect(request, "missing_token");
  }

  // ===== magic_links 検索 (active 行のみ) =====
  const nowIso = new Date().toISOString();
  const { data: row, error: selErr } = await supabaseAdmin
    .from("magic_links")
    .select("id, user_id, expires_at, used_at")
    .eq("token", token)
    .is("used_at", null)
    .gt("expires_at", nowIso)
    .maybeSingle();

  if (selErr) {
    console.error("[auth/verify-magic-link] SELECT error:", selErr);
    return errorRedirect(request, "server_error");
  }
  if (!row) {
    return errorRedirect(request, "invalid_or_expired");
  }

  const linkId = row.id as string;
  const userId = row.user_id as string;

  // ===== 衝突検知 (v1 インタースティシャル) =====
  // 現 Cookie セッション A が存在し、リンク先アカウント B (userId) と別 user_id のとき、
  // サイレントな切替を避ける。ここでは token をまだ消費せず /login/confirm へ誘導し、
  // 確認画面で「続ける」(?confirm=1) が押されたときだけ実際に消費 + Cookie の付け替えをする。
  // A が無い / A.id === B は従来どおり素通し。
  const confirmed = request.nextUrl.searchParams.get("confirm") === "1";
  const current = await getSession(request);
  const conflict = !!current && current.id !== userId;

  // 観測ログ: 衝突検知の判定を数値で残す。値は user_id(uuid) のみ=個人情報なし。
  // token/メールはログしない。切り分け確認後に残す/外すを判断する。
  console.log("[auth/verify-magic-link] decision", {
    hasA: !!current, // 現Cookie(A)が存在したか
    aId: current?.id ?? null, // A の user_id
    bId: userId, // B の user_id (メールのアカウント)
    conflict, // A有り かつ A.id !== B か
    confirmed, // ?confirm=1 か
    action: conflict && !confirmed ? "interstitial" : "passthrough",
  });

  if (conflict && !confirmed) {
    const url = new URL(
      locale === "ja" ? "/login/confirm" : `/${locale}/login/confirm`,
      requestOrigin(request),
    );
    url.searchParams.set("token", token);
    return NextResponse.redirect(url);
  }

  // ===== magic_links.used_at = now() (単発消費) =====
  // race 防止: WHERE used_at IS NULL も追加し、二重消費を atomic に弾く
  const { data: updated, error: updErr } = await supabaseAdmin
    .from("magic_links")
    .update({ used_at: nowIso })
    .eq("id", linkId)
    .is("used_at", null)
    .select("id")
    .maybeSingle();

  if (updErr) {
    console.error("[auth/verify-magic-link] UPDATE error:", updErr);
    return errorRedirect(request, "server_error");
  }
  if (!updated) {
    // 他リクエストが先に消費 (race)
    return errorRedirect(request, "invalid_or_expired");
  }

  // ===== users.email_verified_at を初回のみ SET =====
  // (既に値が入っている場合は触らない、初回確認日時として保持)
  // 更新できた行が返る = このログインで初めてメール確認が済んだ (下の Cookie の扱いで使う)。
  const { data: firstVerified, error: userUpdErr } = await supabaseAdmin
    .from("users")
    .update({ email_verified_at: nowIso })
    .eq("id", userId)
    .is("email_verified_at", null)
    .select("id")
    .maybeSingle();
  if (userUpdErr) {
    // 致命ではない (verified 時刻は監査用)、続行
    console.warn(
      "[auth/verify-magic-link] email_verified_at update warning:",
      userUpdErr.message,
    );
  }

  // The link itself is the user's most recent explicit language choice. Keep
  // follow-up pages and notifications in that language after device switching.
  const { error: localeUpdErr } = await supabaseAdmin
    .from("users")
    .update({ preferred_locale: locale })
    .eq("id", userId);
  if (localeUpdErr) {
    console.warn(
      "[auth/verify-magic-link] preferred_locale update warning:",
      localeUpdErr.message,
    );
  }

  // ===== session Cookie set =====
  // 以前からメール確認が済んでいる行は、token を使い回して他の端末のログインを残す。
  // このログインで初めて確認が済んだ行 (または確認の状態が読めなかった行) は、
  // 未確認のうちに token を持った端末が残らないよう、従来どおり作り直す。
  const keepOtherDevices = loginKeepsOtherDevices({
    firstVerification: Boolean(firstVerified),
    verificationUnknown: Boolean(userUpdErr),
  });
  try {
    if (keepOtherDevices) await signInSession(userId);
    else await rotateSession(userId);
  } catch (err) {
    console.error("[auth/verify-magic-link] session cookie error:", err);
    return errorRedirect(request, "server_error");
  }

  // ===== 着地: /me/[owner_token] (自分のトリセツ) =====
  // 復元の目的は「自分の結果に戻る」なので、B の owner_token を引いて /me/[owner_token] へ。
  // owner_token が無い (レガシー行) 場合のみ /zukan-mine にフォールバック。
  const { data: userRow } = await supabaseAdmin
    .from("users")
    .select("owner_token, scores, diagnosis_completed_at, unmei")
    .eq("id", userId)
    .maybeSingle();
  const ownerToken = (userRow?.owner_token as string | null) ?? null;
  const prefix = locale === "ja" ? "" : `/${locale}`;

  // ゲスト購入のプレースホルダー行 (webhook が email 紐付けのために新規作成する行。
  // scores は中央値固定・diagnosis_completed_at 無し) を /me に飛ばすと、
  // 「診断していないのに中央値のニセ結果」が表示されて不自然 (2026-07-30)。
  // 診断へ着地させれば、診断API (session あり = 同じ user 行を UPDATE) が本物の
  // 結果に置き換え、購入済みの完全版がそのまま有効になる。
  // 判定は「診断完了時刻なし AND スコア未設定 or 中央値のまま」に絞る
  // (diagnosis_completed_at カラム追加前の実診断行を誤って診断へ送らないため)。
  const needsDiagnosis = isUndiagnosedPlaceholderUser(userRow);
  if (needsDiagnosis && userRow) {
    // 運命の設計図の購入者は出生情報の入力が先。マジックリンクの言語を保ち、
    // 韓国語リンクから日本語版 /unmei へ戻してしまわないようにする。
    const dest = userRow.unmei ? `${prefix}/unmei` : `${prefix}/diagnosis`;
    return NextResponse.redirect(new URL(dest, requestOrigin(request)));
  }

  const dest = ownerToken ? `${prefix}/me/${ownerToken}` : prefix || "/";
  return NextResponse.redirect(new URL(dest, requestOrigin(request)));
}
