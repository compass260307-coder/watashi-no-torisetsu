import { measurementChoice } from "@/lib/third-party-measurement";
// プレミアム化 v3 Day 4: 自己診断保存 + session 発行
//
// Cookie wn_session の有無で 2 経路:
//   - 既存 session (Cookie が有効): users 行を UPDATE (option A: 同 user_id 維持)
//     friend_perceptions / integrated_trisetsu との関連を保つため、新規 INSERT は
//     しない。invite_code と owner_token は今までの値を使い続ける (送った招待リンク・
//     ブックマーク・メールの結果 URL を再診断のあとも開けるようにする)
//   - 新規ユーザー (Cookie なし or DB 不一致): createSession で INSERT + Cookie set
//
// Cookie 偽造 (DB に存在しない session_token) 時は getSession が null を返すため
// 自動的に新規ユーザー扱いとなり、新しい session で Cookie を上書きする。

import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  consumeRateLimit,
  isSafeOpaqueToken,
  normalizeOptionalText,
  readJsonObject,
} from "@/lib/api-security";
import { diagnose } from "@/lib/diagnosis";
import { resolveQuestionSet } from "@/lib/question-sets";
import { supabaseAdmin } from "@/lib/supabase-server";
import { checkOrigin } from "@/lib/origin-check";
import { createSession, getSession } from "@/lib/session";
import { isMissingCoreKpiColumn } from "@/lib/core-kpis";
import {
  normalizeProfileAgeGroup,
  normalizeProfileGender,
} from "@/lib/diagnosis-profile";
import { saveDiagnosisLocation } from "@/lib/diagnosis-location-store";
import { saveUserDemographics } from "@/lib/diagnosis-profile-store";
import { sendDetailedReportEmail } from "@/lib/email";
import { isUndiagnosedPlaceholderUser } from "@/lib/placeholder-user";
import { ensureHoshiyomiCreditsFromPurchase } from "@/lib/hoshiyomi/store";
import {
  hasHoshiyomiChatPurchase,
  hasPremiumBundleAccess,
  hasSelfReportAccess,
  hasTarotAccess,
  hasTakoAccess,
  hasUnmeiAccess,
} from "@/lib/entitlements";
import type { AccessProduct } from "@/lib/access-products";
import type { AnswerValue } from "@/lib/types";

export const runtime = "nodejs";

const DIAGNOSIS_QUESTION_COUNT = 50;

type PreDiagnosisUserRow = {
  acquisition_source?: string | null;
  acquisition_campaign?: string | null;
  acquisition_medium?: string | null;
  plan: string | null;
  email: string | null;
  scores: unknown;
  diagnosis_completed_at: string | null;
  invite_code?: string | null;
  owner_token?: string | null;
};

function parseAnswers(value: unknown): Record<number, AnswerValue> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const raw = value as Record<string, unknown>;
  const keys = Object.keys(raw);
  if (
    keys.length !== DIAGNOSIS_QUESTION_COUNT ||
    keys.some((key) => !/^[1-9][0-9]?$/.test(key))
  ) {
    return null;
  }

  const answers: Record<number, AnswerValue> = {};
  for (let questionId = 1; questionId <= DIAGNOSIS_QUESTION_COUNT; questionId++) {
    const answer = raw[String(questionId)];
    if (
      typeof answer !== "number" ||
      !Number.isInteger(answer) ||
      answer < 1 ||
      answer > 7
    ) {
      return null;
    }
    answers[questionId] = answer as AnswerValue;
  }
  return answers;
}

// PR-FIX-3 H6: Math.random() ではなく CSPRNG (crypto.randomBytes) を使用
function generateInviteCode(): string {
  return crypto.randomBytes(8).toString("base64url");
}
function generateOwnerToken(): string {
  return crypto.randomBytes(16).toString("base64url");
}

function normalizeDeliveryEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

export async function POST(request: NextRequest) {
  const originCheck = checkOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.error }, { status: 403 });
  }

  const rateLimit = await consumeRateLimit(request, {
    scope: "diagnosis-submit-ip",
    limit: 6,
    windowSeconds: 600,
  });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many diagnosis submissions. Please try again later." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds ?? 60),
        },
      },
    );
  }

  const parsedBody = await readJsonObject(request, 16 * 1024);
  if (!parsedBody.ok) {
    return NextResponse.json(
      { error: parsedBody.error },
      { status: parsedBody.status },
    );
  }
  const body = parsedBody.value;
  const locale = body.locale ?? "ja";
  if (locale !== "ja" && locale !== "ko" && locale !== "en" && locale !== "id") {
    return NextResponse.json(
      { error: "locale must be ja, ko, en, or id" },
      { status: 400 },
    );
  }

  // ブラウザが送る typeId / scores は信用しない。50問の原回答から必ずサーバーで再計算する。
  const answers = parseAnswers(body.answers);
  if (!answers) {
    return NextResponse.json(
      { error: "All 50 answers must be integers from 1 to 7" },
      { status: 400 },
    );
  }
  // 質問セットごとに「id → ファセット」の対応が違うため、回答と同じセットで採点する。
  // 旧英語版のようにセットも改訂番号も送らない画面は v1。
  // 向きを変えた質問があるため、v2 は画面が送る版 (questionSetRevision) も見て向きを決める。
  const questionSet = resolveQuestionSet(
    body.questionSet,
    locale,
    body.questionSetRevision,
  );
  if (!questionSet) {
    // サーバーが知らない版の回答。別の版の向きで採点すると結果がずれるので、保存しない。
    return NextResponse.json(
      { error: "Unknown question set revision" },
      { status: 400 },
    );
  }
  const result = diagnose(answers, questionSet.questions);
  const {
    typeId,
    scores,
    facetScores,
    fullCode,
    cModifier,
    nModifier,
    modifierLabel,
  } = result;

  const measure = locale !== "en" || measurementChoice(request.headers.get("cookie") ?? "") === "granted";
  const campaign = measure ? normalizeOptionalText(body.campaign, 100) : null;
  const acquisitionMedium = measure ? normalizeOptionalText(body.acquisitionMedium, 100) : null;
  const acquisitionSource = measure ? normalizeOptionalText(body.acquisitionSource, 100) : null;
  const acquisitionCampaign = measure ? normalizeOptionalText(body.acquisitionCampaign, 100) : null;
  // 招待元 (?source=) は招待コードの形のときだけ使う。形の合わない値 (LINE のメニューが付ける
  // "line" など) は「招待元なし」として保存を続ける。ここでエラーにすると、50問答えた人の
  // 送信が必ず失敗する。
  const sourceInviteCode = isSafeOpaqueToken(body.sourceInviteCode)
    ? body.sourceInviteCode
    : null;

  // Phase 1.5-α Day 12-Polish-B: 基本情報ステップで取得したニックネームを users.display_name に保存。
  // クライアント側で trim 済の想定だが、念のため API でも空白除去 + 20 文字制限。
  // 空文字 / 未指定は null (UI 上「あなた」フォールバック)。
  const normalizedDisplayName = normalizeOptionalText(body.displayName, 20);
  // 任意の性別・年代。決めた選択肢だけを通し、診断の保存が済んでから別の表に残す。
  const demographics = {
    gender: normalizeProfileGender(body.gender),
    ageGroup: normalizeProfileAgeGroup(body.ageGroup),
  };

  // Phase 2F: scores jsonb に v2 拡張フィールドをマージ
  const persistedScores = {
    ...scores,
    ...(facetScores ? { facetScores } : {}),
    ...(fullCode ? { fullCode } : {}),
    ...(cModifier ? { cModifier } : {}),
    ...(nModifier ? { nModifier } : {}),
    ...(modifierLabel ? { modifierLabel } : {}),
    // どの質問セットの回答か。セット切り替え前後の比較 (タイプ分布など) に使う。
    questionSet: questionSet.id,
    ...(locale === "en" && questionSet.id === "v2"
      ? { questionSetRevision: body.questionSetRevision }
      : {}),
  };

  const inviteCode = generateInviteCode();
  const ownerToken = generateOwnerToken();
  const diagnosisCompletedAt = new Date().toISOString();

  // sourceInviteCode が指定された場合のみ source_user_id / generation を解決。
  // 再診断時は基本的に sourceInviteCode は付かないため UPDATE 経路では使わない。
  let sourceUserId: string | null = null;
  let generation: number | null = null;
  if (sourceInviteCode) {
    const { data: sourceUser } = await supabaseAdmin
      .from("users")
      .select("id, generation")
      .eq("invite_code", sourceInviteCode)
      .single();
    if (sourceUser) {
      sourceUserId = sourceUser.id;
      generation = (sourceUser.generation ?? 0) + 1;
    }
  } else if (campaign) {
    generation = 0;
  }

  // ===== 既存 session の有無で分岐 =====
  const existing = await getSession(request);

  // ----- 既存ユーザー: UPDATE (同 user_id 維持) -----
  if (existing) {
    let preDiagnosisUser: PreDiagnosisUserRow | null = null;
    const preDiagnosisResult = await supabaseAdmin
      .from("users")
      .select("plan, email, scores, diagnosis_completed_at, acquisition_source, acquisition_campaign, acquisition_medium, invite_code, owner_token")
      .eq("id", existing.id)
      .maybeSingle();
    if (
      isMissingCoreKpiColumn(
        preDiagnosisResult.error,
        "diagnosis_completed_at",
      )
    ) {
      const legacyResult = await supabaseAdmin
        .from("users")
        .select("plan, email, scores, invite_code, owner_token")
        .eq("id", existing.id)
        .maybeSingle();
      if (legacyResult.error) {
        console.warn(
          "[api/diagnosis] pre-diagnosis legacy lookup failed:",
          legacyResult.error.message,
        );
      } else if (legacyResult.data) {
        preDiagnosisUser = {
          ...(legacyResult.data as Omit<
            PreDiagnosisUserRow,
            "diagnosis_completed_at"
          >),
          diagnosis_completed_at: null,
        };
      }
    } else if (preDiagnosisResult.error) {
      console.warn(
        "[api/diagnosis] pre-diagnosis lookup failed:",
        preDiagnosisResult.error.message,
      );
    } else {
      preDiagnosisUser =
        (preDiagnosisResult.data as PreDiagnosisUserRow | null) ?? null;
    }
    let postDiagnosisReportProduct: AccessProduct | null = null;
    let postDiagnosisDestinyFeaturesIncluded = false;
    let postDiagnosisHoshiyomiChatIncluded = false;
    let postDiagnosisHoshiyomiChatCredits = 0;
    let postDiagnosisTarotFeaturesIncluded = false;
    let postDiagnosisFriendFeaturesIncluded = false;
    if (isUndiagnosedPlaceholderUser(preDiagnosisUser)) {
      const [
        selfReportAccess,
        premiumBundleAccess,
        destinyFeaturesAccess,
        hoshiyomiChatAccess,
        hoshiyomiCredits,
        tarotFeaturesAccess,
        friendFeaturesAccess,
      ] = await Promise.all([
          hasSelfReportAccess(existing.id),
          hasPremiumBundleAccess(existing.id),
          hasUnmeiAccess(existing.id),
          hasHoshiyomiChatPurchase(existing.id),
          ensureHoshiyomiCreditsFromPurchase(existing.id),
          hasTarotAccess(existing.id),
          hasTakoAccess(existing.id),
        ]);
      postDiagnosisDestinyFeaturesIncluded = destinyFeaturesAccess;
      postDiagnosisHoshiyomiChatIncluded = hoshiyomiChatAccess;
      postDiagnosisHoshiyomiChatCredits = hoshiyomiCredits.data.total;
      postDiagnosisTarotFeaturesIncluded = tarotFeaturesAccess;
      postDiagnosisFriendFeaturesIncluded = friendFeaturesAccess;
      postDiagnosisReportProduct =
        premiumBundleAccess
          ? "premium_bundle"
          : preDiagnosisUser?.plan === "full"
          ? "full_access"
          : selfReportAccess
            ? "self_report"
            : null;
    }
    const postDiagnosisReportEmail = postDiagnosisReportProduct
      ? normalizeDeliveryEmail(preDiagnosisUser?.email)
      : null;

    // Day 12-Polish-B: displayName が指定されていれば再診断時も上書き
    // (基本情報ステップでニックネーム変更を許容)。未指定 (null) なら触らない。
    const updatePayload: {
      type_id: string;
      scores: typeof persistedScores;
      invite_code: string;
      owner_token: string;
      preferred_locale: "ja" | "ko" | "en" | "id";
      diagnosis_completed_at?: string;
      display_name?: string;
      acquisition_source?: string | null;
      acquisition_campaign?: string | null;
      acquisition_medium?: string | null;
      acquisition_locale?: "ja" | "ko" | "en" | "id";
    } = {
      type_id: typeId,
      scores: persistedScores,
      // 再診断でも招待コードと結果 URL の鍵は変えない。以前は作り直していたため、
      // 友達に送った招待リンクや前の結果 URL が「見つかりません」になっていた。
      // 行の読み取りに失敗して値が分からないときだけ、新しく作る。
      invite_code: preDiagnosisUser?.invite_code || inviteCode,
      owner_token: preDiagnosisUser?.owner_token || ownerToken,
      preferred_locale: locale,
      // 初回の自己診断完了をコホート起点として固定する。再診断では上書きしない。
      diagnosis_completed_at:
        existing.diagnosis_completed_at ?? diagnosisCompletedAt,
    };
    // 購入先行などで作成した未診断ユーザーの初回完了も対象。
    // 既存の帰属がある場合は一組を維持し、再診断では一切補完しない。
    if (isUndiagnosedPlaceholderUser(preDiagnosisUser) &&
        !preDiagnosisUser?.acquisition_source && !preDiagnosisUser?.acquisition_campaign &&
        !preDiagnosisUser?.acquisition_medium) {
      updatePayload.acquisition_source = acquisitionSource;
      updatePayload.acquisition_campaign = acquisitionCampaign;
      updatePayload.acquisition_medium = acquisitionMedium;
      updatePayload.acquisition_locale = locale;
    }
    if (normalizedDisplayName !== null) {
      updatePayload.display_name = normalizedDisplayName;
    }
    const updateResult = await supabaseAdmin
      .from("users")
      .update(updatePayload)
      // campaign / source_user_id / generation / line_user_id / email /
      // email_verified_at / session_token は変更しない (再診断時の user identity を保つ)。
      .eq("id", existing.id)
      .select("id, invite_code, owner_token")
      .single();

    let savedUser = updateResult.data;
    let updateError = updateResult.error;
    if (
      isMissingCoreKpiColumn(updateError, "diagnosis_completed_at")
    ) {
      const legacyUpdatePayload = { ...updatePayload };
      delete legacyUpdatePayload.diagnosis_completed_at;
      const legacyResult = await supabaseAdmin
        .from("users")
        .update(legacyUpdatePayload)
        .eq("id", existing.id)
        .select("id, invite_code, owner_token")
        .single();
      savedUser = legacyResult.data;
      updateError = legacyResult.error;
    }

    if (updateError || !savedUser) {
      console.error(
        "[api/diagnosis] re-diagnosis UPDATE error:",
        updateError,
      );
      return NextResponse.json(
        { error: "Unable to save diagnosis" },
        { status: 500 },
      );
    }

    await Promise.all([
      saveUserDemographics(savedUser.id, demographics),
      saveDiagnosisLocation(savedUser.id, request),
    ]);

    // Every supported locale follows the same post-diagnosis delivery path.
    if (postDiagnosisReportEmail) {
      try {
        await sendDetailedReportEmail({
          to: postDiagnosisReportEmail,
          ownerToken: savedUser.owner_token,
          ownerName: normalizedDisplayName ?? existing.display_name,
          locale,
          product: postDiagnosisReportProduct ?? "full_access",
          destinyFeaturesIncluded: postDiagnosisDestinyFeaturesIncluded,
          hoshiyomiChatIncluded: postDiagnosisHoshiyomiChatIncluded,
          hoshiyomiChatCredits: postDiagnosisHoshiyomiChatCredits,
          tarotFeaturesIncluded: postDiagnosisTarotFeaturesIncluded,
          friendFeaturesIncluded: postDiagnosisFriendFeaturesIncluded,
        });
        console.log("[api/diagnosis] post-diagnosis detailed report email sent", {
          user_id: savedUser.id,
          locale,
        });
      } catch (err) {
        console.error(
          "[api/diagnosis] post-diagnosis detailed report email failed:",
          err instanceof Error ? err.message : String(err),
        );
      }
    }

    return NextResponse.json({
      userId: savedUser.id,
      inviteCode: savedUser.invite_code,
      ownerToken: savedUser.owner_token,
      typeId,
      scores,
      facetScores: facetScores ?? null,
      fullCode: fullCode ?? null,
      cModifier: cModifier ?? null,
      nModifier: nModifier ?? null,
      modifierLabel: modifierLabel ?? null,
      lineLinked: !!existing.line_user_id,
      sessionMode: "updated",
      locale,
      // TikTok広告CV計測: 本人セッションのメール (再診断ユーザーのみ値あり)。
      // クライアントで SHA-256 化して dataLayer に添付する (生値は送信しない)。
      email: measure ? preDiagnosisUser?.email ?? null : null,
    });
  }

  // ----- 新規ユーザー: createSession で INSERT + Cookie set -----
  // Day 12-Polish-B: displayName をそのまま渡す (CreateSessionPayload.display_name は
  // optional null 許容なので空でも安全)
  try {
    const { user } = await createSession({
      type_id: typeId,
      scores: persistedScores,
      invite_code: inviteCode,
      owner_token: ownerToken,
      campaign: campaign || null,
      source_user_id: sourceUserId,
      generation,
      display_name: normalizedDisplayName,
      // Day 12-C3: 媒体/キャンペーン流入元。新規作成時のみ・無ければ NULL。
      // source_user_id / generation (招待ツリー) とは別系統で独立。
      acquisition_source: acquisitionSource,
      acquisition_campaign: acquisitionCampaign,
      acquisition_medium: acquisitionMedium,
      acquisition_locale: locale,
      preferred_locale: locale,
      diagnosis_completed_at: diagnosisCompletedAt,
    });

    await Promise.all([
      saveUserDemographics(user.id, demographics),
      saveDiagnosisLocation(user.id, request),
    ]);

    return NextResponse.json({
      userId: user.id,
      inviteCode,
      ownerToken,
      typeId,
      scores,
      facetScores: facetScores ?? null,
      fullCode: fullCode ?? null,
      cModifier: cModifier ?? null,
      nModifier: nModifier ?? null,
      modifierLabel: modifierLabel ?? null,
      lineLinked: false,
      sessionMode: "created",
      locale,
      // 新規ユーザーはこの時点でメール未取得 (マジックリンク/購入時に入る)。
      email: null,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[api/diagnosis] createSession error:", msg);
    return NextResponse.json(
      { error: "Unable to save diagnosis" },
      { status: 500 },
    );
  }
}
