import "server-only";

import { timingSafeEqual } from "node:crypto";

import type { SessionUser } from "./session";
import { supabaseAdmin } from "./supabase-server";

/**
 * 社内向け数値画面を開いてよいログインか。
 *
 * 確認済みのログインメールが internal_dashboard_viewers にある人だけ通す。
 * 許可リストは DB に置き、URL やコードには鍵を持たせない。表が無い・読めない
 * ときは「許可しない」に倒す。
 */
export async function isInternalDashboardViewer(
  user: SessionUser | null,
): Promise<boolean> {
  const email = user?.email?.trim().toLowerCase();
  if (!user || !email || !user.email_verified_at) return false;

  const { data, error } = await supabaseAdmin
    .from("internal_dashboard_viewers")
    .select("email")
    .eq("email", email)
    .maybeSingle();

  if (error) {
    console.error("[internal-numbers] viewer lookup failed", {
      code: error.code,
      message: error.message,
    });
    return false;
  }
  return Boolean(data);
}

/** 読み取り専用の鍵の、最低限の長さ (推測されにくい長さだけを受け付ける)。 */
const READ_TOKEN_MIN_LENGTH = 32;

/**
 * 読み取り専用の鍵 (INTERNAL_NUMBERS_READ_TOKEN) が付いた問い合わせか。
 * Claude などがログインなしで数値を読むための入口。`Authorization: Bearer <鍵>` で渡す。
 * 鍵が設定されていない・短すぎるときは、常に「通さない」。読むだけの入口 (GET) でだけ使う。
 */
export function hasInternalNumbersReadToken(request: Request): boolean {
  const expected = process.env.INTERNAL_NUMBERS_READ_TOKEN?.trim() ?? "";
  if (expected.length < READ_TOKEN_MIN_LENGTH) return false;
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  if (!match) return false;
  const actual = Buffer.from(match[1]);
  const wanted = Buffer.from(expected);
  return actual.length === wanted.length && timingSafeEqual(actual, wanted);
}

/** 数値を読んでよいか: 許可リストのログイン、または読み取り専用の鍵。 */
export async function canReadInternalNumbers(
  request: Request,
  user: SessionUser | null,
): Promise<boolean> {
  if (hasInternalNumbersReadToken(request)) return true;
  return isInternalDashboardViewer(user);
}
