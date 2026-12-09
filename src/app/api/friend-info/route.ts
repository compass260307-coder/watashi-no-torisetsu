// Phase 1.5-α Day 12-C3: friend-info API を拡張
// /friend/[inviteCode] の Koi 風入口で A のタイプ情報 (名 / コード / 修飾ラベル / 色 / 副題)
// を表示するため、display_name に加えて公開可能なタイプ情報を返す。
//
// セキュリティ方針 (PR-FIX-2 維持):
//   - owner_token は引き続き返さない (推測不可な認可キー)
//   - 返すのは「invite_code を持つ人にとってだけ価値ある情報」(タイプ名 / コード / 色 / 副題)
//   - これらは結果ページでも公開される情報のため漏洩リスク評価は変わらない

import { supabaseAdmin } from "@/lib/supabase-server";
import { NextRequest, NextResponse } from "next/server";
import { torisetsuTypes } from "@/lib/torisetsu-data";
import { buildFullCode, classifyModifier } from "@/lib/diagnosis";
import { getModifierLabel } from "@/lib/modifier-data";
import { classifySixteenType } from "@/lib/sixteen-types";
// 32タイプ: friend ページの①本文フラグ分岐用に owner の32 id も返す (型名/画像は16のまま)
import { classifyThirtyTwoType } from "@/lib/thirty-two-types";
import type {
  BigFiveDimension,
  CModifier,
  NModifier,
  TorisetsuTypeId,
} from "@/lib/types";

type StoredScores = Partial<Record<BigFiveDimension, number>> & {
  fullCode?: string;
  cModifier?: CModifier;
  nModifier?: NModifier;
  modifierLabel?: string;
};

function deriveLabels(
  typeId: string,
  stored: StoredScores,
): { fullCode: string; modifierLabel: string } {
  let fullCode = stored.fullCode ?? "";
  let modifierLabel = stored.modifierLabel ?? "";
  if (!fullCode || !modifierLabel) {
    const dimScores: Record<BigFiveDimension, number> = {
      E: typeof stored.E === "number" ? stored.E : 5,
      A: typeof stored.A === "number" ? stored.A : 5,
      O: typeof stored.O === "number" ? stored.O : 5,
      C: typeof stored.C === "number" ? stored.C : 5,
      N: typeof stored.N === "number" ? stored.N : 5,
    };
    const { cModifier, nModifier } = classifyModifier(dimScores);
    if (!fullCode) {
      fullCode = buildFullCode(
        typeId as TorisetsuTypeId,
        cModifier,
        nModifier,
      );
    }
    if (!modifierLabel) {
      modifierLabel = getModifierLabel(cModifier, nModifier);
    }
  }
  return { fullCode, modifierLabel };
}

export async function GET(request: NextRequest) {
  const inviteCode = request.nextUrl.searchParams.get("code");

  if (!inviteCode) {
    return NextResponse.json({ error: "Missing code" }, { status: 400 });
  }

  // owner_token は外部に返さない (PR-FIX-2 維持)。
  // 公開可能なタイプ情報 (type_id / scores / display_name) を取得。
  const { data, error } = await supabaseAdmin
    .from("users")
    .select("display_name, type_id, scores")
    .eq("invite_code", inviteCode)
    .maybeSingle();

  if (error) {
    // 読み取りの失敗 (一時的な不調など) は、存在しないコードと区別する。404 にすると、
    // 正しい招待リンクでも画面が「無効なリンク」と表示して、友達が回答できなくなる。
    // 画面は 404 以外の失敗を「名前が出ないだけで回答はできる」として扱う。
    console.error("[api/friend-info] lookup error:", error.message);
    return NextResponse.json({ error: "lookup_failed" }, { status: 503 });
  }
  if (!data) {
    // 存在しない invite_code は 404 で明示する。従来は 200 + {displayName: null} で
    // 有効コードと区別できず、友達が30問答え終わった後の送信で初めて失敗していた。
    // 消費者は /friend/[inviteCode] のみで、404 を無効リンク画面の表示に使う。
    return NextResponse.json({ error: "invalid_code" }, { status: 404 });
  }

  const typeId = (data.type_id as string | null) ?? null;
  const stored = (data.scores ?? {}) as StoredScores;

  let typeName: string | null = null;
  let typeSubtitle: string | null = null;
  let typeColor: string | null = null;
  let fullCode: string | null = null;
  let modifierLabel: string | null = null;

  if (typeId) {
    const meta = torisetsuTypes[typeId as TorisetsuTypeId];
    typeName = meta?.name ?? null;
    typeSubtitle = (meta?.subtitle as string | undefined) ?? null;
    typeColor = meta?.color ?? null;
    const derived = deriveLabels(typeId, stored);
    fullCode = derived.fullCode || null;
    modifierLabel = derived.modifierLabel || null;
  }

  // Day 12-Polish-E: /friend ランディングを /me レイアウト流用版にするため、
  // owner の 16 タイプ id (取扱説明書/取扱注意/相性の本文・キャラ画像の lookup キー) を返す。
  // scores から決定的に派生する公開可能情報 (8 タイプ名や fullCode と同じ class)。owner_token は返さない。
  const sixteenTypeId = classifySixteenType(stored);
  const thirtyTwoTypeId = classifyThirtyTwoType(stored);

  return NextResponse.json({
    displayName: (data.display_name as string | null) ?? null,
    typeId,
    typeName,
    typeSubtitle,
    typeColor,
    fullCode,
    modifierLabel,
    sixteenTypeId,
    thirtyTwoTypeId,
  });
}
