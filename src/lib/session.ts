// プレミアム化 v3 Day 2: Cookie ベース session 管理
//
// Web ファースト + ログインなしモデルの認可基盤。
// 既存 src/lib/liff-verify.ts (LIFF id_token 検証) を Day 4 以降で
// この session module に差し替える。
//
// データモデル: users.session_token (nanoid 32, UNIQUE, nullable)
// 計画書: docs/PREMIUM_V3_DAY1_MIGRATION_PLAN.md § 3
//
// 注: Day 2 計画書では createSession() を引数なしの想定で書かれているが、
// users テーブルは type_id / scores / invite_code / owner_token に NOT NULL
// 制約がある (Day 1 で「既存スキーマ非破壊」方針を確定)。
// このため createSession は診断結果データを受け取る引数を持つ。
// 呼び出し側は /api/diagnosis (Day 4 で置換予定)。

import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { nanoid } from "nanoid";

import { isMissingCoreKpiColumn } from "./core-kpis";
import { resolveLoginSessionToken } from "./session-login-token";
import {
  SESSION_COOKIE_NAME,
  SESSION_MARKER_COOKIE_NAME,
  SESSION_ACCESS_CACHE_COOKIE_NAME,
  SESSION_SIGNED_IN_COOKIE_NAME,
} from "./session-constants";
import { supabaseAdmin } from "./supabase-server";

export { SESSION_COOKIE_NAME } from "./session-constants";
const TOKEN_LENGTH = 32; // nanoid 32 文字 = 192 bit エントロピー
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

const SESSION_USER_COLUMNS =
  "id, type_id, owner_token, email, email_verified_at, display_name, line_user_id, diagnosis_completed_at";
const LEGACY_SESSION_USER_COLUMNS =
  "id, type_id, owner_token, email, email_verified_at, display_name, line_user_id";

export interface SessionUser {
  id: string;
  type_id: string;
  owner_token: string | null;
  email: string | null;
  email_verified_at: string | null;
  display_name: string | null;
  line_user_id: string | null;
  diagnosis_completed_at: string | null;
}

export interface CreateSessionPayload {
  type_id: string;
  scores: unknown;
  invite_code: string;
  owner_token: string;
  display_name?: string | null;
  campaign?: string | null;
  source_user_id?: string | null;
  generation?: number | null;
  line_user_id?: string | null;
  // Day 12-C3: SNS媒体別＋キャンペーン別の流入元 (新規作成時のみ・first-touch)。
  // source_user_id / generation (招待ツリー) とは別系統。
  acquisition_source?: string | null;
  acquisition_campaign?: string | null;
  acquisition_medium?: string | null;
  // 診断データは言語共通。初回流入言語と現在の表示言語だけを別カラムで持つ。
  acquisition_locale?: "ja" | "ko" | "en" | "id";
  preferred_locale?: "ja" | "ko" | "en" | "id";
  diagnosis_completed_at?: string;
}

function generateSessionToken(): string {
  return nanoid(TOKEN_LENGTH);
}

function buildCookieOptions(): {
  httpOnly: true;
  secure: boolean;
  sameSite: "lax";
  path: "/";
  maxAge: number;
} {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ONE_YEAR_SECONDS,
  };
}

function buildSessionMarkerCookieOptions(): {
  httpOnly: false;
  secure: boolean;
  sameSite: "lax";
  path: "/";
  maxAge: number;
} {
  return {
    ...buildCookieOptions(),
    httpOnly: false,
  };
}

// merged_into 列が (migration 未適用で) 無い環境を検出する。検出時は列なしで
// 再クエリして従来動作にフォールバックするため、migration とデプロイの順序に依存しない。
function isMissingColumn(error: unknown, column: string): boolean {
  if (!error) return false;
  const e = error as {
    message?: string;
    code?: string;
    details?: string;
    hint?: string;
  };
  const text = `${e.message ?? ""} ${e.code ?? ""} ${e.details ?? ""} ${e.hint ?? ""}`.toLowerCase();
  return (
    text.includes(column) &&
    (text.includes("42703") ||
      text.includes("pgrst204") ||
      text.includes("does not exist") ||
      text.includes("schema cache"))
  );
}

// users を 1 行取得し SessionUser + merged_into を返す。
// merged_into 列が無い環境 (migration 前) や diagnosis_completed_at が無いレガシー環境でも壊れない。
async function fetchSessionRow(
  by: "session_token" | "id",
  value: string,
): Promise<{ user: SessionUser; mergedInto: string | null } | null> {
  let res = await supabaseAdmin
    .from("users")
    .select(`${SESSION_USER_COLUMNS}, merged_into`)
    .eq(by, value)
    .maybeSingle();

  // merged_into 列が未追加 → 列なしで再クエリ (従来動作・merged_into は null 扱い)
  if (isMissingColumn(res.error, "merged_into")) {
    res = await supabaseAdmin
      .from("users")
      .select(SESSION_USER_COLUMNS)
      .eq(by, value)
      .maybeSingle();
  }

  // diagnosis_completed_at が無いレガシー環境
  if (isMissingCoreKpiColumn(res.error, "diagnosis_completed_at")) {
    const legacy = await supabaseAdmin
      .from("users")
      .select(LEGACY_SESSION_USER_COLUMNS)
      .eq(by, value)
      .maybeSingle();
    if (legacy.error) {
      console.error("[session] fetchSessionRow legacy query error:", legacy.error);
      return null;
    }
    if (!legacy.data) return null;
    return {
      user: { ...(legacy.data as object), diagnosis_completed_at: null } as SessionUser,
      mergedInto: null,
    };
  }

  if (res.error) {
    console.error("[session] fetchSessionRow query error:", res.error);
    return null;
  }
  if (!res.data) return null;

  const row = res.data as Record<string, unknown>;
  const mergedInto = (row.merged_into as string | null | undefined) ?? null;
  delete row.merged_into; // SessionUser には含めない (内部解決用)
  return { user: row as unknown as SessionUser, mergedInto };
}

/**
 * リクエストの Cookie から session を解決して users 行を返す。
 *
 * Cookie 不在 / token に一致する users 行なし → null。
 *
 * 使い分け:
 *   - API route (Route Handler): getSession(request)
 *   - Server Component / Server Action: getSession() (next/headers cookies() を使用)
 *
 * 認可済み API route の入口で呼ぶ:
 *   const user = await getSession(request);
 *   if (!user) return new Response("Unauthorized", { status: 401 });
 */
export async function getSession(
  request?: NextRequest,
): Promise<SessionUser | null> {
  let token: string | undefined;
  if (request) {
    token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  } else {
    const c = await cookies();
    token = c.get(SESSION_COOKIE_NAME)?.value;
  }
  if (!token) return null;

  const first = await fetchSessionRow("session_token", token);
  if (!first) return null;

  // tombstone: merged_into を辿って勝者を返す (統合済みユーザーの session / 招待URL を維持)。
  // merged_into が NULL なら手前の行をそのまま返す = 既存ユーザーは従来通り。
  // 連鎖・循環対策で最大 3 ホップ。勝者が見つからなければ手前の行を返す。
  let current = first;
  const seen = new Set<string>([current.user.id]);
  let hops = 0;
  while (current.mergedInto && hops < 3) {
    if (seen.has(current.mergedInto)) break; // 循環防御
    const next = await fetchSessionRow("id", current.mergedInto);
    if (!next) break;
    seen.add(next.user.id);
    current = next;
    hops += 1;
  }
  return current.user;
}

/**
 * 新規 users 行を session_token 付きで INSERT し、レスポンスに Cookie をセット。
 *
 * /api/diagnosis から呼び出される想定。診断結果 (type_id / scores 等) を
 * payload で受け取る (users の NOT NULL 制約を満たすため)。
 *
 * 戻り値: 作成された users 行 + 生成された token。
 */
export async function createSession(
  userData: CreateSessionPayload,
): Promise<{ user: SessionUser; token: string }> {
  const token = generateSessionToken();

  const { data, error } = await supabaseAdmin
    .from("users")
    .insert({ ...userData, session_token: token })
    .select(SESSION_USER_COLUMNS)
    .single();

  let createdUser: SessionUser | null = (data as SessionUser | null) ?? null;
  let createError = error;
  if (isMissingCoreKpiColumn(error, "diagnosis_completed_at")) {
    const legacyUserData = { ...userData };
    delete legacyUserData.diagnosis_completed_at;
    const legacyResult = await supabaseAdmin
      .from("users")
      .insert({ ...legacyUserData, session_token: token })
      .select(LEGACY_SESSION_USER_COLUMNS)
      .single();
    createError = legacyResult.error;
    createdUser = legacyResult.data
      ? ({
          ...legacyResult.data,
          diagnosis_completed_at: null,
        } as SessionUser)
      : null;
  }

  if (createError || !createdUser) {
    throw new Error(
      `createSession failed: ${createError?.message ?? "no row returned"}`,
    );
  }

  const c = await cookies();
  c.set(SESSION_COOKIE_NAME, token, buildCookieOptions());
  c.set(
    SESSION_MARKER_COOKIE_NAME,
    "1",
    buildSessionMarkerCookieOptions(),
  );
  c.set(SESSION_ACCESS_CACHE_COOKIE_NAME, nanoid(16), buildSessionMarkerCookieOptions());

  return { user: createdUser, token };
}

/**
 * ログイン成立時に、この端末へ session Cookie を渡す。
 *
 * すでに users.session_token があればそれをそのまま使う (作り直さない)。
 * これにより、スマホと PC など複数の端末で同じアカウントに入ったままでいられる。
 * token が無い行 (レガシー行など) のときだけ新しく作る。
 *
 * 呼んでよいのは、このログインより前からメール確認が済んでいた行だけ
 * (理由は session-login-token.ts)。それ以外と、ほかの端末をまとめて
 * 締め出したいときは rotateSession を使う。
 */
export async function signInSession(userId: string): Promise<string> {
  const token = await resolveLoginSessionToken(
    userId,
    {
      async read(id) {
        const { data, error } = await supabaseAdmin
          .from("users")
          .select("session_token")
          .eq("id", id)
          .maybeSingle();
        if (error) {
          throw new Error(`signInSession read failed: ${error.message}`);
        }
        return (data?.session_token as string | null | undefined) ?? null;
      },
      async claimIfEmpty(id, fresh) {
        const { data, error } = await supabaseAdmin
          .from("users")
          .update({ session_token: fresh })
          .eq("id", id)
          .is("session_token", null)
          .select("id")
          .maybeSingle();
        if (error) {
          throw new Error(`signInSession claim failed: ${error.message}`);
        }
        return Boolean(data);
      },
    },
    generateSessionToken,
  );

  const c = await cookies();
  c.set(SESSION_COOKIE_NAME, token, buildCookieOptions());
  c.set(
    SESSION_MARKER_COOKIE_NAME,
    "1",
    buildSessionMarkerCookieOptions(),
  );
  c.set(SESSION_ACCESS_CACHE_COOKIE_NAME, nanoid(16), buildSessionMarkerCookieOptions());
  c.set(SESSION_SIGNED_IN_COOKIE_NAME, "1", buildSessionMarkerCookieOptions());

  return token;
}

/**
 * 既存ユーザーの session_token を再生成 (rotate)。
 * 初めてメール確認が済んだログインと、全端末をまとめてログアウトさせたいとき
 * (端末の紛失など) に呼ぶ。確認済みの行への通常のログインでは signInSession を
 * 使う (rotate すると他の端末が弾かれる)。
 *
 * 旧 token は即座に無効化される (UNIQUE 制約 + UPDATE で上書き)。
 */
export async function rotateSession(userId: string): Promise<string> {
  const token = generateSessionToken();

  const { error } = await supabaseAdmin
    .from("users")
    .update({ session_token: token })
    .eq("id", userId);

  if (error) {
    throw new Error(`rotateSession failed: ${error.message}`);
  }

  const c = await cookies();
  c.set(SESSION_COOKIE_NAME, token, buildCookieOptions());
  c.set(
    SESSION_MARKER_COOKIE_NAME,
    "1",
    buildSessionMarkerCookieOptions(),
  );
  c.set(SESSION_ACCESS_CACHE_COOKIE_NAME, nanoid(16), buildSessionMarkerCookieOptions());
  c.set(SESSION_SIGNED_IN_COOKIE_NAME, "1", buildSessionMarkerCookieOptions());

  return token;
}

/**
 * session を破棄: DB の session_token を NULL にし、Cookie を削除。
 * ログアウト操作・アカウント削除の前段で呼ぶ。idempotent。
 */
export async function destroySession(userId: string): Promise<void> {
  const { error } = await supabaseAdmin
    .from("users")
    .update({ session_token: null })
    .eq("id", userId);

  if (error) {
    console.error("[session] destroySession DB update error:", error);
    // Cookie 側は削除を試みる (DB エラーでも Cookie は消す)
  }

  const c = await cookies();
  c.delete(SESSION_COOKIE_NAME);
  c.delete(SESSION_MARKER_COOKIE_NAME);
  c.delete(SESSION_ACCESS_CACHE_COOKIE_NAME);
  c.delete(SESSION_SIGNED_IN_COOKIE_NAME);
}

/**
 * ログアウト。この端末の Cookie だけを消す。
 *
 * session_token は DB に残すので、同じアカウントに入っているほかの端末はそのまま
 * 使える (ログアウトは端末ごとに行う)。メール未登録の行でも token は残るので、
 * Cookie を持っているほかの端末から結果に戻れる。
 *
 * 全端末をまとめて締め出す必要があるとき (端末の紛失など) は rotateSession を使う。
 */
export async function signOutSession(): Promise<void> {
  const c = await cookies();
  c.delete(SESSION_COOKIE_NAME);
  c.delete(SESSION_MARKER_COOKIE_NAME);
  c.delete(SESSION_ACCESS_CACHE_COOKIE_NAME);
  c.delete(SESSION_SIGNED_IN_COOKIE_NAME);
}
