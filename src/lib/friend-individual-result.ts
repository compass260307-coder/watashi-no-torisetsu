import "server-only";

import { notFound, redirect } from "next/navigation";
import { hasTakoAccess } from "./entitlements";
import { FRIEND_QUESTIONS_V2 } from "./friend-questions-v2";
import { sixteenTypes } from "./sixteen-types";
import { supabaseAdmin } from "./supabase-server";
import { baseIdOf, type ThirtyTwoTypeId } from "./thirty-two-types";
import type { AnswerValue } from "./types";

export interface FriendIndividualPageProps {
  params: Promise<{ token: string; perceptionId: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export function friendPreviewType(sp: Awaited<FriendIndividualPageProps["searchParams"]>) {
  const type = sp.previewType;
  if (process.env.NODE_ENV === "production" && sp.fromPreview !== "1") return null;
  if (typeof type !== "string" || !/^[a-z-]+__[NR]$/.test(type)) return null;
  const id = type as ThirtyTwoTypeId;
  return Object.hasOwn(sixteenTypes, baseIdOf(id)) ? id : null;
}

export function friendPreviewQuery(sp: Awaited<FriendIndividualPageProps["searchParams"]>) {
  const query = new URLSearchParams();
  for (const key of ["previewType", "fromPreview", "friends", "lock", "demo", "invite", "inviteLook", "layout"]) {
    const value = sp[key];
    if (typeof value === "string") query.set(key, value);
  }
  return `?${query}`;
}

export function friendPreviewScale(type: ThirtyTwoTypeId, perceptionId: string, count = FRIEND_QUESTIONS_V2.length): AnswerValue[] {
  let seed = Array.from(type + perceptionId).reduce((hash, ch) => Math.imul(hash, 31) + ch.charCodeAt(0), 0);
  return FRIEND_QUESTIONS_V2.slice(0, count).map(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (1 + seed % 7) as AnswerValue;
  });
}

export async function getPaidFriendResult(token: string, perceptionId: string) {
  const { data: user } = await supabaseAdmin
    .from("users")
    .select("id, display_name")
    .eq("owner_token", token)
    .maybeSingle();
  if (!user) notFound();
  if (!(await hasTakoAccess(user.id))) redirect(`/tako/${encodeURIComponent(token)}`);

  const { data: perception } = await supabaseAdmin
    .from("friend_perceptions")
    .select("perceiver_name, friend_answer_id, owner_message")
    .eq("id", perceptionId)
    .eq("target_user_id", user.id)
    .maybeSingle();
  if (!perception) notFound();
  return { user, perception };
}

function isAnswerValue(value: unknown): value is AnswerValue {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 7;
}

export async function readFriendAnswerPreviews(userId: string, firstOnly?: string) {
  // 設問別の表示範囲は閲覧画面ではなく回答時の言語で限定する。言語不明の回答も除外する。
  // 数字のキーを配列の添字と区別する。未購入なら先頭の友達の最初の回答だけを読む。
  const fields = firstOnly ? 'q1:answers->scale->"1"' : 'q1:answers->scale->"1",q2:answers->scale->"2",q3:answers->scale->"3"';
  let query = supabaseAdmin.from("friend_perceptions")
    .select(`id,answer:friend_answers!inner(${fields})`)
    .eq("target_user_id", userId)
    .eq("answer.user_id", userId)
    .eq("answer.answers->v", 2)
    .eq("answer.answers->>locale", "ja");
  if (firstOnly) query = query.eq("id", firstOnly);
  const { data, error } = await query.overrideTypes<
    { id: string; answer: { q1: unknown; q2?: unknown; q3?: unknown } }[], { merge: false }
  >();
  if (error) throw new Error("友達の回答を読み込めませんでした。");
  const previews = new Map<string, AnswerValue[]>();
  for (const { id, answer } of data ?? []) {
    const values = firstOnly ? [answer.q1] : [answer.q1, answer.q2, answer.q3];
    if (values.every(isAnswerValue)) previews.set(id, values);
  }
  return previews;
}

export async function readFriendScale(userId: string, answerId: string | null): Promise<AnswerValue[] | null> {
  if (!answerId) return null;
  const { data, error } = await supabaseAdmin
    .from("friend_answers")
    .select("scale:answers->scale")
    .eq("id", answerId)
    .eq("user_id", userId)
    .eq("answers->v", 2)
    .eq("answers->>locale", "ja")
    .maybeSingle();
  if (error) throw new Error("友達の回答を読み込めませんでした。");
  const scale: unknown = data?.scale;
  if (!scale || typeof scale !== "object" || Array.isArray(scale)) return null;

  const values = FRIEND_QUESTIONS_V2.map(({ id }) => (scale as Record<string, unknown>)[id]);
  return values.every(isAnswerValue) ? values : null;
}
