// プレミアム化 v2 Week 2 T2-7: Stripe Webhook ハンドラ
//
// POST /api/webhook/stripe
//   - Stripe からの Webhook を受信、署名検証して event 別に処理
//   - 認可: Stripe 署名 (STRIPE_WEBHOOK_SECRET) のみ。LIFF id_token は不要
//   - 対応 event:
//       checkout.session.completed   即時決済が paid のときだけ購入特典を解放
//       checkout.session.async_payment_succeeded 遅延決済の支払い確定後に購入特典を解放
//       checkout.session.async_payment_failed    遅延決済の失敗ログ + Slack アラート
//       checkout.session.expired     未完了Checkoutの再利用状態を解放
//       payment_intent.payment_failed 失敗ログ + Slack アラート (DB 更新なし)
//
// Idempotency (二重 Webhook 着信耐性):
//   第 1 層: payment_history.stripe_session_id UNIQUE 制約
//            upsert ignoreDuplicates で吸収
//   第 2 層: integrated_trisetsu.payment_id UNIQUE 部分インデックス
//            existing チェック + INSERT race condition は code='23505' で吸収
//
// 設計判断 (計画書 v2 O4 / O5 反映):
//   - 内部 fetch を廃止、AI 生成は after() で同 Function 内直接呼び出し
//     (INTERNAL_API_TOKEN 不要、HTTP 往復不要)
//   - Webhook は 200 を素早く返す (Stripe のリトライ機構を発火させない)
//     after() の AI 生成は最大 100 秒程度かかるため maxDuration を引き上げ
//   - 差額購入の前提商品が全額返金された場合は、依存する上位購入も冪等に自動返金

import crypto from "crypto";
import { purchaseMeasurementAllowed } from "@/lib/third-party-measurement";
import { NextRequest, NextResponse, after } from "next/server";
import type Stripe from "stripe";
import { supabaseAdmin } from "@/lib/supabase-server";
import { getStripe } from "@/lib/stripe-server";
import { sendSlackAlert } from "@/lib/slack-alert";
import { sendDetailedReportEmail } from "@/lib/email";
import { classifyType } from "@/lib/diagnosis";
import { runForUser } from "@/lib/unmei/generateWorker.mjs";
import { normalizePaywallSource } from "@/lib/paywall-source";
import {
  isUndiagnosedPlaceholderUser,
  PLACEHOLDER_SCORES,
} from "@/lib/placeholder-user";
import {
  isCoreKpiPaymentSchemaPending,
  isMissingCoreKpiColumn,
} from "@/lib/core-kpis";
import {
  ensureHoshiyomiCreditsFromPurchase,
  grantHoshiyomiCreditsToTarget,
  isMissingHoshiyomiStore,
  revokeHoshiyomiCredits,
} from "@/lib/hoshiyomi/store";
import {
  validAccessPaymentRows,
  type AccessPaymentRow,
} from "@/lib/entitlements";
import {
  hoshiyomiChatCreditTarget,
  KO_RESULT_UPGRADE_OFFER_VERSION,
  RESULT_UPGRADE_OFFER_VERSION,
  purchaseIncludesDestinyFeatures,
  purchaseIncludesFriendFeatures,
  purchaseIncludesHoshiyomiChat,
  purchaseIncludesTarotFeatures,
} from "@/lib/access-products";
import {
  deliverServerPurchaseConversions,
  enqueueServerPurchaseConversions,
  type ServerPurchaseConversionInput,
} from "@/lib/server-purchase-conversions";
import { enqueueLineResultUpgrade, isLineResultUpgradePurchase, processLineResultUpgrade } from "@/lib/line-upgrade-fulfillment";
import { pushLineMessages, quickReplies } from "@/lib/line";
import { lineFreeTotalLimit } from "@/lib/line-alice";
import {
  buildLinePlusCheckoutUrl,
  hasActiveLinePlus,
  linePlusPlanPriceId,
} from "@/lib/line-plus";
import {
  isLinePlusPassPlan,
  isLinePlusSubscriptionPlan,
  LINE_PLUS_PLANS,
  type LinePlusSubscriptionPlanId,
} from "@/lib/line-plus-products";
import { recordLineEvent } from "@/lib/line-events";

function guestToken(bytes: number): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

type PurchaseLocale = "ja" | "ko" | "en" | "id";

function purchaseLocale(session: Stripe.Checkout.Session): PurchaseLocale {
  return session.metadata?.locale === "ko"
    ? "ko"
    : session.metadata?.locale === "en"
      ? "en"
      : session.metadata?.locale === "id"
        ? "id"
      : "ja";
}

export const runtime = "nodejs";
// AI 生成 (after) で最大 100 秒程度 + 余裕
export const maxDuration = 300;

async function queueServerPurchaseConversions(
  input: ServerPurchaseConversionInput,
): Promise<void> {
  if (!purchaseMeasurementAllowed(input.session.metadata)) return;
  // This required, idempotent queue write completes the replay-safe webhook
  // sequence before Stripe receives 200. Provider I/O runs after the response
  // and may fail without delaying access grants or purchase emails.
  await enqueueServerPurchaseConversions(input);
  after(async () => {
    const result = await deliverServerPurchaseConversions(input);
    if (result.failed > 0) {
      console.warn("[webhook/stripe] purchase conversion queued for retry", {
        stripe_session_id: input.session.id,
        failed: result.failed,
      });
    }
  });
}

function isManagedAlicePlusCheckout(
  session: Stripe.Checkout.Session,
): boolean {
  return (
    session.metadata?.product === "alice_plus" ||
    session.metadata?.product === "alice_plus_pass"
  );
}

/** 確定・失効したSessionを二重課金ガードの進行中attemptから外す。 */
async function clearAlicePlusCheckoutAttempt(
  session: Stripe.Checkout.Session,
): Promise<void> {
  if (!isManagedAlicePlusCheckout(session)) return;
  const { error } = await supabaseAdmin.rpc(
    "clear_line_plus_checkout_attempt",
    { p_checkout_session_id: session.id },
  );
  if (error) {
    throw new Error(
      `[alice_plus] checkout attempt cleanup failed: ${error.message}`,
    );
  }
}

export async function POST(request: NextRequest) {
  // ===== Stripe 環境チェック =====
  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.json(
      { error: "STRIPE_SECRET_KEY not configured" },
      { status: 500 },
    );
  }
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json(
      { error: "STRIPE_WEBHOOK_SECRET not configured" },
      { status: 500 },
    );
  }

  // ===== 署名検証 (raw body 必須) =====
  const sig = request.headers.get("stripe-signature");
  if (!sig) {
    return NextResponse.json(
      { error: "Missing stripe-signature header" },
      { status: 400 },
    );
  }
  // Next.js App Router の Request.text() は raw body をそのまま返すので
  // 署名検証に使える (middleware で body を変更していない前提)
  const rawBody = await request.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret);
  } catch (err) {
    console.error("[webhook/stripe] signature verify failed:", err);
    return NextResponse.json(
      { error: "Webhook signature verification failed" },
      { status: 400 },
    );
  }

  // ===== event 別ハンドラ =====
  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object as Stripe.Checkout.Session;
        const isAlicePlusSubscription =
          session.metadata?.product === "alice_plus" &&
          session.mode === "subscription";
        const isMonthlyTrialCheckout =
          isAlicePlusSubscription &&
          (session.metadata?.plan_id === undefined ||
            session.metadata.plan_id === "monthly") &&
          session.payment_status === "no_payment_required";

        if (session.payment_status !== "paid") {
          // 初回月額の7日無料は正常に no_payment_required で完了する。
          // customer.subscription.createdだけに任せると歓迎pushと加入KPIが欠けるため、
          // Checkout Session側でも処理する (いずれのupsertも冪等)。
          if (
            event.type === "checkout.session.completed" &&
            isMonthlyTrialCheckout
          ) {
            await handleAlicePlusCheckoutPaid(stripe, session);
            await clearAlicePlusCheckoutAttempt(session);
            break;
          }

          // completed は「Checkout 入力完了」であり、遅延決済ではまだ未払いの場合がある。
          // この時点では権限・購入イベント・メールを一切発行せず、
          // async_payment_succeeded が届くまで待つ。
          if (event.type === "checkout.session.completed") {
            // PayPay 等の遅延決済では completed 時点で未払いが正常。想定内なので
            // 200 で受領し(break)、後続の async_payment_succeeded を待つ。warn ログのみ残す。
            console.warn("[webhook/stripe] checkout awaiting payment (deferred)", {
              session_id: session.id,
              payment_status: session.payment_status,
            });
            break;
          }

          // async_payment_succeeded なのに paid でない状態は想定外。
          // 500 を返して Stripe に再送させ、権限の取りこぼしを防ぐ。
          throw new Error(
            `async payment succeeded but session is ${session.payment_status}: ${session.id}`,
          );
        }
        // Alice Plus (LINE) 月額サブスク: 買い切り系の権利付与/payment_history とは別系統で、
        // line_plus_subscriptions に Stripe の状態を写すだけ。
        if (isAlicePlusSubscription) {
          await handleAlicePlusCheckoutPaid(stripe, session);
          await clearAlicePlusCheckoutAttempt(session);
          break;
        }
        // Alice Plus期間パス: time_pass行を書き、既存期限があれば加算する。
        if (session.metadata?.product === "alice_plus_pass") {
          await handleAlicePlusPassCheckoutPaid(
            session,
            new Date(event.created * 1000).toISOString(),
          );
          await clearAlicePlusCheckoutAttempt(session);
          break;
        }
        // 旧Alice Plus 1週間パス (¥480) の未配信Webhook互換。新規販売はしない。
        if (session.metadata?.product === "alice_plus_week") {
          await handleAlicePlusWeekCheckoutPaid(
            session,
            new Date(event.created * 1000).toISOString(),
          );
          break;
        }
        // 旧Alice Plus 無期限プランの未配信Webhook互換。新規販売はしない。
        if (session.metadata?.product === "alice_plus_lifetime") {
          await handleAlicePlusLifetimeCheckoutPaid(
            session,
            new Date(event.created * 1000).toISOString(),
          );
          break;
        }
        await handleCheckoutPaid(
          session,
          new Date(event.created * 1000).toISOString(),
        );
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        await syncLinePlusSubscription(subscription);
        break;
      }
      case "checkout.session.async_payment_failed": {
        const session = event.data.object as Stripe.Checkout.Session;
        await handleCheckoutAsyncPaymentFailed(session);
        await clearAlicePlusCheckoutAttempt(session);
        break;
      }
      case "checkout.session.expired": {
        const session = event.data.object as Stripe.Checkout.Session;
        await clearAlicePlusCheckoutAttempt(session);
        break;
      }
      case "payment_intent.payment_failed": {
        const intent = event.data.object as Stripe.PaymentIntent;
        await handlePaymentFailed(intent);
        break;
      }
      case "charge.refunded": {
        const charge = event.data.object as Stripe.Charge;
        await handleChargeRefunded(
          charge,
          new Date(event.created * 1000).toISOString(),
        );
        break;
      }
      default:
        // 未対応 event は静かにスキップ (Stripe Dashboard で多めにイベント送付している場合の保険)
        break;
    }
  } catch (err) {
    console.error("[webhook/stripe] handler error:", err);
    await sendSlackAlert("🚨 Stripe Webhook 処理失敗", {
      event_type: event.type,
      event_id: event.id,
      error: err instanceof Error ? err.message : String(err),
    });
    // 500 を返すと Stripe がリトライしてくれる。Idempotency 対応済なので安全。
    return NextResponse.json({ error: "Handler error" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}

// ---------- 全課金経路共通: ログイン用 email バックフィル ----------
// マジックリンク復元 (POST /api/auth/request-magic-link) は users.email が
// 埋まっている行しか救えない。従来 email を永続化するのは create-session の
// body 入力経路のみで、perception_unlock (¥500 個別解除) や Stripe 側の email
// 入力欄経由では users.email が NULL のまま残り、機種変・キャッシュ削除で
// 課金済みユーザーが復元不能になる穴があった。全 checkout.session.completed が
// payment_kind 分岐の手前で必ず通るここで、Stripe 確定 email を 1 箇所で埋める。
//
// 冪等 & 非破壊: WHERE id = userId AND email IS NULL。
//   - 二重 Webhook 着信 → 2 回目は既設なので 0 行更新の no-op
//   - create-session が事前に入れた「ログイン用メール」を上書きしない
//     (先に入れた方が残る fill-if-empty)。両者は競合せず相補的。
//   - users.email は UNIQUE ではない (再診断で複数行が同一 email を持ち得る) ため
//     id 指定の UPDATE で UNIQUE 衝突は起きない。
// best-effort: 失敗しても throw しない (決済記録と Webhook 200 応答を止めない)。
//
// スコープ外メモ (課金本格開始前・実害小のため今回は未対応・別 PR):
//   ① 本 PR 以前に email=NULL のまま課金済みの既存行はここでは埋まらない
//      (Webhook は新規イベントのみ)。要・一度きりのバックフィル是正。
//   ② request-magic-link は同一 email 複数行のうち created_at 最新 1 行しか
//      復元先にしない。複数端末で別 user_id 課金した場合、旧行の課金が
//      取り残される。復元先マージ / 課金集約は別課題。
function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const v = raw.trim().toLowerCase();
  if (v.length === 0 || v.length > 254) return null;
  // create-session / request-magic-link と同じ簡易 email 検証
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return null;
  return v;
}

async function persistLoginEmailIfEmpty(
  userId: string,
  session: Stripe.Checkout.Session,
): Promise<void> {
  // 優先順: 客が Checkout で確定した値 > prefill(customer_email) > metadata 保険
  const email =
    normalizeEmail(session.customer_details?.email) ??
    normalizeEmail(session.customer_email) ??
    normalizeEmail(session.metadata?.email);
  if (!email) return;

  // best-effort: この関数は決済記録より前に呼ばれるため、DB エラーでも例外でも
  // 絶対に外へ throw しない (throw すると handleCheckoutCompleted が中断し
  // payment_history の記録が飛ぶ)。返り値 error・予期せぬ reject の両方を握りつぶす。
  try {
    const { error } = await supabaseAdmin
      .from("users")
      .update({ email })
      .eq("id", userId)
      .is("email", null); // 冪等 & 非破壊の肝: 空の行だけ埋める

    if (error) {
      console.error(
        "[webhook/stripe] login email backfill failed (continuing):",
        error.message,
      );
    }
  } catch (err) {
    console.error(
      "[webhook/stripe] login email backfill threw (continuing):",
      err instanceof Error ? err.message : String(err),
    );
  }
}

async function persistPurchaseLocale(
  session: Stripe.Checkout.Session,
  userId: string | null,
): Promise<void> {
  const locale = purchaseLocale(session);
  if (locale === "ja") return;
  const email =
    normalizeEmail(session.customer_details?.email) ??
    normalizeEmail(session.customer_email) ??
    normalizeEmail(session.metadata?.email);
  try {
    if (email) {
      await supabaseAdmin
        .from("users")
        .update({ preferred_locale: locale })
        .eq("email", email);
    }
    if (userId) {
      await supabaseAdmin
        .from("users")
        .update({ preferred_locale: locale })
        .eq("id", userId);
    }
  } catch (err) {
    console.error("[webhook/stripe] preferred locale update failed", err);
  }
}

async function resolveUserIdForSession(session: Stripe.Checkout.Session): Promise<string | null> {
  const metadataUserId = typeof session.metadata?.user_id === "string" && session.metadata.user_id.length > 0 ? session.metadata.user_id : null;
  if (metadataUserId) return metadataUserId;

  const email = normalizeEmail(session.customer_details?.email) ?? normalizeEmail(session.customer_email) ?? normalizeEmail(session.metadata?.email);
  if (!email) return null;

  const { data } = await supabaseAdmin.from("users").select("id").eq("email", email).order("created_at", { ascending: false }).limit(1).maybeSingle();
  return data?.id ?? null;
}

// ---------- フルアクセス(全解放) 完了: email 優先で紐付け (ゲスト決済対応) ----------
// 紐付けキー: Stripe 確定 email を優先 → user_id (metadata)。片方でもあれば紐付く。
//   ① email があれば: 同 email の users を全部 plan='full' (再診断で複数行あっても全部有効)。
//   ② user_id があれば: その行も plan='full' + email backfill (空なら埋める)。
//   ③ どちらにも紐付かない完全ゲスト: email でプレースホルダー users を新規作成 (plan='full')。
//      後日ログイン→診断で本物のトリセツに UPDATE され、plan は保持される。
// 冪等: plan/full_access_at の UPDATE は何度届いても同結果。②③は ① で拾えなければ通る。
async function grantFullAccessByEmailOrId(
  session: Stripe.Checkout.Session,
  userId: string | null,
): Promise<string> {
  const email =
    normalizeEmail(session.customer_details?.email) ??
    normalizeEmail(session.customer_email) ??
    normalizeEmail(session.metadata?.email);
  const nowIso = new Date().toISOString();
  let linked = false;
  let paymentUserId = userId;

  // ① email 優先: 同 email の全 users を full に
  if (email) {
    const linkResult = await supabaseAdmin
      .from("users")
      .update({ plan: "full" })
      .eq("email", email)
      .select("id, diagnosis_completed_at, created_at");

    let linkedUsers = linkResult.data as Array<{
      id: string;
      diagnosis_completed_at: string | null;
      created_at: string;
    }> | null;
    let linkError = linkResult.error;
    if (isMissingCoreKpiColumn(linkError, "diagnosis_completed_at")) {
      const legacyResult = await supabaseAdmin
        .from("users")
        .update({ plan: "full" })
        .eq("email", email)
        .select("id, created_at");
      linkError = legacyResult.error;
      linkedUsers = legacyResult.data
        ? legacyResult.data.map((row) => ({
            ...row,
            diagnosis_completed_at: null,
          }))
        : null;
    }
    if (linkError) {
      throw new Error(`[full_access] email link failed: ${linkError.message}`);
    }
    if (linkedUsers && linkedUsers.length > 0) {
      linked = true;
      // Anonymous checkout with an already-known email has no metadata.user_id.
      // Attribute it deterministically to the most recently diagnosed row.
      const candidate = [...linkedUsers].sort((a, b) => {
        const aAt = Date.parse(
          (a.diagnosis_completed_at as string | null) ??
            (a.created_at as string),
        );
        const bAt = Date.parse(
          (b.diagnosis_completed_at as string | null) ??
            (b.created_at as string),
        );
        return bAt - aAt;
      })[0];
      paymentUserId ??= candidate.id as string;
      await supabaseAdmin
        .from("users")
        .update({ full_access_at: nowIso })
        .eq("email", email)
        .is("full_access_at", null);
    }
  }

  // ② user_id 行も full + email backfill (空なら)
  if (userId) {
    const { error } = await supabaseAdmin
      .from("users")
      .update({ plan: "full" })
      .eq("id", userId);
    if (error) {
      throw new Error(`[full_access] id link failed: ${error.message}`);
    }
    linked = true;
    await supabaseAdmin
      .from("users")
      .update({ full_access_at: nowIso })
      .eq("id", userId)
      .is("full_access_at", null);
    if (email) {
      await supabaseAdmin
        .from("users")
        .update({ email })
        .eq("id", userId)
        .is("email", null);
    }
  }

  // ③ 完全ゲスト: email でプレースホルダー users を新規作成 (ログイン→診断で本物に UPDATE)
  if (!linked) {
    if (!email) {
      // email も user_id も無い = 復元不能 (Stripe が email を収集する前提なので通常来ない)。
      throw new Error(
        `[full_access] no email and no user_id for session ${session.id}`,
      );
    }
    const { data, error } = await supabaseAdmin
      .from("users")
      .insert({
        email,
        plan: "full",
        full_access_at: nowIso,
        owner_token: guestToken(16),
        invite_code: guestToken(8),
        type_id: classifyType(PLACEHOLDER_SCORES),
        scores: PLACEHOLDER_SCORES,
      })
      .select("id")
      .single();
    if (error || !data?.id) {
      throw new Error(
        `[full_access] guest user create failed: ${error?.message ?? "no id returned"}`,
      );
    }
    paymentUserId = data.id as string;
  }

  if (!paymentUserId) {
    throw new Error(
      `[full_access] payment user could not be resolved for session ${session.id}`,
    );
  }

  console.log("[webhook/stripe] full_access granted", {
    user_id: userId ?? "(guest)",
    email: email ? "set" : "none",
    linked,
  });
  return paymentUserId;
}

// Full-access revenue source of truth. Unlike the analytics event, this record is
// required: an insert failure makes Stripe retry the webhook until the fact is saved.
async function recordFullAccessPayment(
  session: Stripe.Checkout.Session,
  userId: string,
  paidAt: string,
  product: "full_access" | "premium_bundle" = "full_access",
): Promise<void> {
  if (session.amount_total === null || !session.currency) {
    throw new Error(
      `[full_access] missing amount/currency for paid session ${session.id}`,
    );
  }

  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : (session.payment_intent?.id ?? null);
  const paymentKind =
    product === "premium_bundle" ? "premium_bundle" : "full_access";
  const paymentRecord = {
    user_id: userId,
    payment_kind: paymentKind,
    stripe_session_id: session.id,
    stripe_payment_intent_id: paymentIntentId,
    // Legacy column name. Values are minor units for the row's currency, so the
    // currency must always be read alongside it (IDR/USD are two-decimal).
    amount_jpy: session.amount_total,
    amount_refunded_minor: 0,
    currency: session.currency,
    status: "completed" as const,
    paid_at: paidAt,
    updated_at: paidAt,
    metadata: {
      product,
      upgrade_from: session.metadata?.upgrade_from ?? "none",
      destiny_access_policy:
        session.metadata?.destiny_access_policy ?? "legacy_included",
      hoshiyomi_chat_policy:
        session.metadata?.hoshiyomi_chat_policy ?? "legacy_full_five",
      tarot_access_policy:
        session.metadata?.tarot_access_policy ?? "legacy_not_included",
      friend_access_policy:
        session.metadata?.friend_access_policy ?? "legacy_included",
      aisho_access_policy:
        session.metadata?.aisho_access_policy ?? "legacy_included",
      source: normalizePaywallSource(session.metadata?.paywall_source),
      locale: purchaseLocale(session),
      paywall_version: session.metadata?.paywall_version ?? "legacy",
      ...(session.metadata?.regional_offer_version ? {
        regional_offer_version: session.metadata.regional_offer_version,
        price_market: session.metadata.price_market,
      } : {}),
      placement: session.metadata?.paywall_placement ?? "unknown",
      return_to: session.metadata?.return_to ?? "me",
    },
  };

  const { error } = await supabaseAdmin
    .from("payment_history")
    .upsert(paymentRecord, {
      onConflict: "stripe_session_id",
      ignoreDuplicates: true,
    });
  if (isCoreKpiPaymentSchemaPending(error)) {
    throw new Error(
      `[${product}] payment schema is not ready for ${session.id}: ${error?.message ?? "unknown schema error"}`,
    );
  }
  if (error) {
    throw new Error(`[${product}] payment record failed: ${error.message}`);
  }
}

// 学生向けライトの権限源。plan='full' は付けず、この completed 決済と
// metadata の商品ポリシーから自己診断・PDF・友達機能を解放する。
async function recordSelfReportPayment(
  session: Stripe.Checkout.Session,
  userId: string,
  paidAt: string,
): Promise<void> {
  if (session.amount_total === null || !session.currency) {
    throw new Error(
      `[self_report] missing amount/currency for paid session ${session.id}`,
    );
  }

  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : (session.payment_intent?.id ?? null);
  const { error } = await supabaseAdmin.from("payment_history").upsert(
    {
      user_id: userId,
      payment_kind: "self_report",
      stripe_session_id: session.id,
      stripe_payment_intent_id: paymentIntentId,
      amount_jpy: session.amount_total,
      amount_refunded_minor: 0,
      currency: session.currency,
      status: "completed",
      paid_at: paidAt,
      updated_at: paidAt,
      metadata: {
        product: "self_report",
        friend_access_policy:
          session.metadata?.friend_access_policy ?? "legacy_included",
        aisho_access_policy:
          session.metadata?.aisho_access_policy ?? "legacy_included",
        hoshiyomi_chat_policy:
          session.metadata?.hoshiyomi_chat_policy ?? "none",
        source: normalizePaywallSource(session.metadata?.paywall_source),
        locale: purchaseLocale(session),
        paywall_version: session.metadata?.paywall_version ?? "legacy",
        placement: session.metadata?.paywall_placement ?? "unknown",
        return_to: session.metadata?.return_to ?? "me",
      },
    },
    { onConflict: "stripe_session_id", ignoreDuplicates: true },
  );
  // self_report はこの行自体が権限源。制約未適用などで保存できない場合は必ず
  // webhook を再試行させ、支払い済みなのにロックされた状態を確定させない。
  if (error) {
    throw new Error(`[self_report] payment record failed: ${error.message}`);
  }
}

async function recordUnmeiPayment(
  session: Stripe.Checkout.Session,
  userId: string,
  product: "unmei" | "unmei_upgrade",
  paidAt: string,
): Promise<void> {
  if (session.amount_total === null || !session.currency) {
    throw new Error(`[${product}] missing amount/currency for ${session.id}`);
  }
  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : (session.payment_intent?.id ?? null);
  const { error } = await supabaseAdmin.from("payment_history").upsert(
    {
      user_id: userId,
      payment_kind: product,
      stripe_session_id: session.id,
      stripe_payment_intent_id: paymentIntentId,
      amount_jpy: session.amount_total,
      amount_refunded_minor: 0,
      currency: session.currency,
      status: "completed",
      paid_at: paidAt,
      updated_at: paidAt,
      metadata: {
        product,
        locale: purchaseLocale(session),
        source: normalizePaywallSource(session.metadata?.paywall_source),
        paywall_version: session.metadata?.paywall_version ?? "legacy",
        placement: session.metadata?.paywall_placement ?? "unknown",
        return_to: session.metadata?.return_to ?? "unmei",
      },
    },
    { onConflict: "stripe_session_id", ignoreDuplicates: true },
  );
  if (error) {
    throw new Error(`[${product}] payment record failed: ${error.message}`);
  }
}

// self_report の購入先ユーザーを解決する。既存ユーザーの plan は変更しない。
// 完全ゲストは診断前プレースホルダーを plan='free' で作り、診断時に同じ行を更新する。
async function resolveSelfReportUser(
  session: Stripe.Checkout.Session,
  userId: string | null,
): Promise<string> {
  const email =
    normalizeEmail(session.customer_details?.email) ??
    normalizeEmail(session.customer_email) ??
    normalizeEmail(session.metadata?.email);

  if (userId) {
    if (email) {
      await supabaseAdmin
        .from("users")
        .update({ email })
        .eq("id", userId)
        .is("email", null);
    }
    return userId;
  }

  if (!email) {
    throw new Error(
      `[self_report] no email and no user_id for session ${session.id}`,
    );
  }

  const { data: existing, error: selectError } = await supabaseAdmin
    .from("users")
    .select("id")
    .eq("email", email)
    .order("diagnosis_completed_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (selectError) {
    throw new Error(`[self_report] user lookup failed: ${selectError.message}`);
  }
  if (existing?.id) return existing.id as string;

  const { data: created, error: createError } = await supabaseAdmin
    .from("users")
    .insert({
      email,
      plan: "free",
      owner_token: guestToken(16),
      invite_code: guestToken(8),
      type_id: classifyType(PLACEHOLDER_SCORES),
      scores: PLACEHOLDER_SCORES,
    })
    .select("id")
    .single();
  if (createError || !created?.id) {
    throw new Error(
      `[self_report] guest user create failed: ${createError?.message ?? "no id returned"}`,
    );
  }
  return created.id as string;
}

// ---------- フルアクセス特典: 詳細レポートお届けメール ----------
// grantFullAccessByEmailOrId の後に呼ぶ (users 行が必ず存在する状態)。
// 宛先 = Stripe 確定 email (無ければ users.email)。リンク先は /me/[owner_token] と
// /report/[owner_token]/pdf。診断前ゲスト購入のプレースホルダー行には送らず、
// /api/diagnosis が本物の owner_token に更新した後で届ける。
// best-effort: 失敗しても throw しない (grant は完了済み。Webhook 200 応答を止めない)。
// 注意: Stripe が同一 event を再送した場合はメールも再送され得る (grant 系は冪等なので
// 実害は重複メール 1 通のみ。頻発するようなら payment_history 側の冪等キー参照で抑止)。
async function sendDetailedReportEmailBestEffort(
  session: Stripe.Checkout.Session,
  userId: string | null,
): Promise<void> {
  try {
    const stripeEmail =
      normalizeEmail(session.customer_details?.email) ??
      normalizeEmail(session.customer_email) ??
      normalizeEmail(session.metadata?.email);

    // owner_token の解決: user_id 優先 → email の最新行
    let row: {
      owner_token: string | null;
      display_name: string | null;
      email: string | null;
      diagnosis_completed_at: string | null;
      scores: unknown;
    } | null = null;
    if (userId) {
      const { data } = await supabaseAdmin
        .from("users")
        .select(
          "owner_token, display_name, email, diagnosis_completed_at, scores",
        )
        .eq("id", userId)
        .maybeSingle();
      row = data ?? null;
    }
    if (!row && stripeEmail) {
      const { data } = await supabaseAdmin
        .from("users")
        .select(
          "owner_token, display_name, email, diagnosis_completed_at, scores",
        )
        .eq("email", stripeEmail)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      row = data ?? null;
    }

    const to = stripeEmail ?? normalizeEmail(row?.email);
    if (!row?.owner_token || !to) {
      console.warn("[webhook/stripe] report email skipped", {
        has_token: !!row?.owner_token,
        has_email: !!to,
      });
      return;
    }

    if (isUndiagnosedPlaceholderUser(row)) {
      console.log(
        "[webhook/stripe] detailed report email deferred until diagnosis",
        {
          session_id: session.id,
          locale: purchaseLocale(session),
        },
      );
      return;
    }

    await sendDetailedReportEmail({
      resultUpgrade: session.metadata?.offer_version === KO_RESULT_UPGRADE_OFFER_VERSION ||
        session.metadata?.offer_version === RESULT_UPGRADE_OFFER_VERSION ||
        isLineResultUpgradePurchase(session),
      salesChannel: session.metadata?.locale === "ja" && session.metadata?.sales_channel === "line" ? "line" : undefined,
      to,
      ownerToken: row.owner_token,
      ownerName: row.display_name,
      locale: purchaseLocale(session),
      product:
        session.metadata?.product === "self_report"
          ? "self_report"
          : session.metadata?.product === "premium_bundle"
            ? "premium_bundle"
            : "full_access",
      destinyFeaturesIncluded:
        session.metadata?.product === "premium_bundle" ||
        (session.metadata?.product !== "self_report" &&
          purchaseIncludesDestinyFeatures(
            "full_access",
            session.metadata?.destiny_access_policy,
            session.metadata?.locale,
          )),
      hoshiyomiChatIncluded:
        session.metadata?.product === "premium_bundle" ||
        (session.metadata?.product !== "self_report" &&
          purchaseIncludesHoshiyomiChat(
            "full_access",
            session.metadata?.hoshiyomi_chat_policy,
          )),
      hoshiyomiChatCredits:
        session.metadata?.product === "self_report"
          ? 0
          : hoshiyomiChatCreditTarget(
              session.metadata?.product === "premium_bundle"
                ? "premium_bundle"
                : "full_access",
              session.metadata?.hoshiyomi_chat_policy,
            ),
      tarotFeaturesIncluded:
        session.metadata?.product === "premium_bundle" ||
        (session.metadata?.product === "full_access" &&
          purchaseIncludesTarotFeatures(
            "full_access",
            session.metadata?.tarot_access_policy,
          )),
      friendFeaturesIncluded: purchaseIncludesFriendFeatures(
        session.metadata?.product === "premium_bundle"
          ? "premium_bundle"
          : session.metadata?.product === "self_report"
            ? "self_report"
            : "full_access",
        session.metadata?.friend_access_policy,
      ),
      purchaseAmountJpy:
        session.currency === "jpy" ? session.amount_total : null,
      purchaseAmountMinor: session.amount_total,
      purchaseCurrency: session.currency,
    });
    console.log("[webhook/stripe] detailed report email sent");
  } catch (err) {
    console.error(
      "[webhook/stripe] detailed report email failed (continuing):",
      err instanceof Error ? err.message : String(err),
    );
  }
}

function purchaseEventId(eventName: string, checkoutSessionId: string): string {
  const hex = crypto
    .createHash("sha256")
    .update(`stripe_webhook_event\0${eventName}\0${checkoutSessionId}`)
    .digest("hex")
    .slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// 購入イベントの重複防止は、決済IDから決まる purchaseEventId を主キーにした
// insert の一意制約 (23505) で行う。以前は挿入前に
// metadata->>stripe_session_id で events を検索していたが、索引が無く
// purchase_completed 全行を読むため、DBが混むと statement timeout になり
// webhook が 500 を返していた (2026-11-19〜20 に19回。Stripe再送で全件回復)。
// ランダムIDで記録された旧形式の行は 2026-08-28 が最後なので、それ以前に
// 作られた Checkout を手動再送したときだけ従来の検索で重複を防ぐ。
const LEGACY_PURCHASE_EVENT_ID_CUTOFF_SECONDS = Date.UTC(2026, 8, 1) / 1000;

async function legacyPurchaseEventExists(
  eventName: string,
  session: Stripe.Checkout.Session,
): Promise<boolean> {
  if (session.created >= LEGACY_PURCHASE_EVENT_ID_CUTOFF_SECONDS) return false;
  const { data: existing, error: selectError } = await supabaseAdmin
    .from("events")
    .select("id")
    .eq("event_name", eventName)
    .eq("metadata->>stripe_session_id", session.id)
    .limit(1);
  if (selectError) {
    throw new Error(
      `[webhook] ${eventName} dedup check failed: ${selectError.message}`,
    );
  }
  return Boolean(existing && existing.length > 0);
}

/** 歓迎pushの前に決定的IDを確保し、Stripe再送での二重通知を防ぐ。 */
async function recordLineEventOnFirstDelivery(input: {
  eventName: string;
  id: string;
  metadata: Record<string, unknown>;
}): Promise<boolean> {
  const { error } = await supabaseAdmin.from("events").insert({
    id: input.id,
    event_name: input.eventName,
    owner_token: null,
    locale: "ja",
    metadata: input.metadata,
  });
  if (!error) return true;
  if (error.code !== "23505") {
    console.error("[webhook/stripe] line event insert failed", {
      event_name: input.eventName,
      message: error.message,
    });
  }
  return false;
}

// 課金ファネル計測: 決済完了イベントを events に記録。
// Stripe は webhook を再送するため、決済IDから決まる主キーで冪等化 (既存があれば挿入しない)。
// 計測失敗は throw してStripeに再送させ、権限だけ付いて計測が欠ける状態を残さない。
async function recordPurchaseCompletedEvent(
  session: Stripe.Checkout.Session,
  userId: string,
  paidAt: string,
): Promise<void> {
  if (!purchaseMeasurementAllowed(session.metadata)) return;
  const locale = purchaseLocale(session);
  const product =
    session.metadata?.product ??
    session.metadata?.payment_kind ??
    "unknown";
  if (await legacyPurchaseEventExists("purchase_completed", session)) return;
  const { error: insertError } = await supabaseAdmin.from("events").insert({
      id: purchaseEventId("purchase_completed", session.id),
      event_name: "purchase_completed",
      created_at: paidAt,
      owner_token:
        typeof session.metadata?.owner_token === "string"
          ? session.metadata.owner_token || null
          : null,
      locale,
      metadata: {
        checkout_attempt_id:
          session.metadata?.checkout_attempt_id ?? "legacy",
        stripe_session_id: session.id,
        user_id: userId,
        product,
        guest: session.metadata?.guest === "1",
        amount_total: session.amount_total ?? null,
        currency: session.currency ?? null,
        upgrade_from: session.metadata?.upgrade_from ?? "none",
        destiny_access_policy:
          session.metadata?.destiny_access_policy ?? "legacy_included",
        hoshiyomi_chat_policy:
          session.metadata?.hoshiyomi_chat_policy ?? "legacy_full_five",
        tarot_access_policy:
          session.metadata?.tarot_access_policy ?? "legacy_not_included",
        friend_access_policy:
          session.metadata?.friend_access_policy ?? "legacy_included",
        aisho_access_policy:
          session.metadata?.aisho_access_policy ?? "legacy_included",
        paywall_version: session.metadata?.paywall_version ?? "legacy",
        ...(session.metadata?.regional_offer_version ? {
          regional_offer_version: session.metadata.regional_offer_version,
          price_market: session.metadata.price_market,
        } : {}),
        placement: session.metadata?.paywall_placement ?? "unknown",
        source: normalizePaywallSource(session.metadata?.paywall_source),
        return_to:
          session.metadata?.return_to === "tako"
            ? "tako"
            : session.metadata?.return_to === "aisho"
              ? "aisho"
              : session.metadata?.return_to === "unmei"
                ? "unmei"
              : session.metadata?.return_to === "hoshiyomi"
                  ? "hoshiyomi"
                  : session.metadata?.return_to === "tarot"
                    ? "tarot"
                    : "me",
        locale,
      },
    });
  if (insertError && insertError.code !== "23505") {
    throw new Error(
      `[webhook] purchase_completed event insert failed: ${insertError.message}`,
    );
  }
}

// unmei 系の購入イベントも purchase_completed と同様に stripe_session_id で冪等化する。
// AI 生成タイムアウト → Stripe 再送のたびに行が増え、同一決済が最大5行入っていた
// (2026-08-08 実測)。集計はユニーク数で数えるが、期間フィルタと組み合わさると
// 再送行が「期間内の初回」に化けて決済日がズレるため、挿入自体を1回にする。
async function recordUnmeiPurchaseEventOnce(
  eventName: "unmei_purchase_complete" | "unmei_upgrade_complete",
  session: Stripe.Checkout.Session,
  userId: string | null,
  paidAt: string,
): Promise<void> {
  if (await legacyPurchaseEventExists(eventName, session)) return;
  const ownerToken =
      typeof session.metadata?.owner_token === "string" &&
      session.metadata.owner_token
        ? session.metadata.owner_token
        : null;
  const { error: insertError } = await supabaseAdmin.from("events").insert({
      id: purchaseEventId(eventName, session.id),
      event_name: eventName,
      created_at: paidAt,
      owner_token: ownerToken,
      metadata: {
        stripe_session_id: session.id,
        user_id: userId,
        owner_token: ownerToken,
        product:
          eventName === "unmei_purchase_complete" ? "unmei" : "unmei_upgrade",
        amount_total: session.amount_total ?? null,
        currency: session.currency ?? "jpy",
        paywall_version: session.metadata?.paywall_version ?? "legacy",
        placement: session.metadata?.paywall_placement ?? "unknown",
        source: normalizePaywallSource(session.metadata?.paywall_source),
      },
    });
  if (insertError && insertError.code !== "23505") {
    throw new Error(`[webhook] ${eventName} insert failed: ${insertError.message}`);
  }
}

// ---------- 支払い確定済み Checkout Session の共通処理 ----------
// checkout.session.completed (即時決済) と checkout.session.async_payment_succeeded
// (遅延決済) のどちらからも、payment_status='paid' を確認した後だけ呼ぶ。
// ===== Alice Plus (LINE) 月額サブスク =====

const ALICE_PLUS_WELCOME_MESSAGE = (
  manageUrl: string,
  planId: LinePlusSubscriptionPlanId,
): string =>
  [
    `${LINE_PLUS_PLANS[planId].label}へようこそ！これからは無料枠を超えて、たっぷりお話しできます。`,
    "深掘り占い(恋愛運・友達運・勉強運)とタロット占いも解放されました。さっそく「タロット占い」って送ってみてくださいね。",
    "",
    "プランの確認・解約はこちらからいつでもどうぞ。",
    manageUrl,
  ].join("\n");

function resolveSubscriptionPlanId(input: {
  metadataPlanId: unknown;
  stripePriceId: string | null;
}): LinePlusSubscriptionPlanId | null {
  // Portalで月額↔年額を変更してもsubscription metadataは古いままの
  // ことがある。現在のSubscriptionItemのPriceを最優先にする。
  if (
    input.stripePriceId &&
    input.stripePriceId === linePlusPlanPriceId("annual")
  ) {
    return "annual";
  }
  if (
    input.stripePriceId &&
    input.stripePriceId === linePlusPlanPriceId("monthly")
  ) {
    return "monthly";
  }
  // Priceが取得できた場合、intervalやmetadataだけで未知の商品を受け入れない。
  if (input.stripePriceId) return null;
  if (isLinePlusSubscriptionPlan(input.metadataPlanId)) {
    return input.metadataPlanId;
  }
  return null;
}

/**
 * サブスクの Checkout 完了。Stripe から最新の subscription を取り直して同期し、
 * ようこそメッセージを push する。取り直しに失敗しても加入は確定しているので、
 * 最低限の行を upsert して customer.subscription.* の後続イベントに補完を任せる。
 */
async function handleAlicePlusCheckoutPaid(
  stripe: Stripe,
  session: Stripe.Checkout.Session,
): Promise<void> {
  const metadata = session.metadata ?? {};
  const userId = metadata.user_id;
  const lineUserId = metadata.line_user_id;
  const subscriptionId =
    typeof session.subscription === "string"
      ? session.subscription
      : session.subscription?.id;
  if (!userId || !lineUserId || !subscriptionId) {
    // リトライしても直らない毒。200 で受領し Slack で手動対応に回す。
    console.error(
      `[webhook/stripe] alice_plus missing metadata (acknowledged): ${session.id}`,
    );
    await sendSlackAlert("⚠️ alice_plus: metadata不足で受領のみ", {
      session_id: session.id,
    });
    return;
  }

  const metadataPriceId = metadata.stripe_price_id || null;
  // annual導入前のCheckout Sessionはplan_idを持たないが、当時はmonthlyのみ。
  const resolvedPlanId = resolveSubscriptionPlanId({
    metadataPlanId: metadata.plan_id,
    stripePriceId: metadataPriceId,
  });
  if (metadataPriceId && !resolvedPlanId) {
    throw new Error("[alice_plus] unsupported Checkout Price");
  }
  const planId = resolvedPlanId ?? "monthly";

  let synced = false;
  try {
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    await syncLinePlusSubscription(subscription, {
      checkoutSessionId: session.id,
    });
    synced = true;
  } catch (caught) {
    console.error("[webhook/stripe] alice_plus subscription retrieve failed", {
      subscription_id: subscriptionId,
      message: caught instanceof Error ? caught.message : String(caught),
    });
  }

  if (!synced) {
    const customerId =
      typeof session.customer === "string"
        ? session.customer
        : (session.customer?.id ?? null);
    const { error } = await supabaseAdmin.from("line_plus_subscriptions").upsert(
      {
        stripe_subscription_id: subscriptionId,
        stripe_customer_id: customerId,
        user_id: userId,
        line_user_id: lineUserId,
        plan_key: planId,
        stripe_price_id: metadataPriceId,
        stripe_checkout_session_id: session.id,
        status:
          session.payment_status === "no_payment_required"
            ? "trialing"
            : "active",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "stripe_subscription_id" },
    );
    // upsert まで失敗したら 500 で Stripe に再送させる (Plus 付与の取りこぼし防止)
    if (error) {
      throw new Error(`[alice_plus] subscription upsert failed: ${error.message}`);
    }
  }

  // Stripe再送で二重記録しないよう決定的ID (sessionId由来) で冪等化
  const shouldSendWelcome = await recordLineEventOnFirstDelivery({
    eventName: "line_plus_subscribed",
    id: purchaseEventId("line_plus_subscribed", session.id),
    metadata: {
      amount_total: session.amount_total ?? null,
      currency: session.currency ?? "jpy",
      plan_id: planId,
    },
  });

  if (!shouldSendWelcome) return;

  // push は best effort。失敗しても加入自体は成立している
  try {
    await pushLineMessages(lineUserId, [
      {
        type: "text",
        text: ALICE_PLUS_WELCOME_MESSAGE(
          buildLinePlusCheckoutUrl(lineUserId),
          planId,
        ),
        quickReply: quickReplies("タロット占い", "恋愛運", "友達運", "勉強運"),
      },
    ]);
  } catch (caught) {
    console.error("[webhook/stripe] alice_plus welcome push failed", {
      message: caught instanceof Error ? caught.message : String(caught),
    });
  }
}

/**
 * Alice Plus期間パスの権利付与。Stripe再送はCheckout Session IDで冪等化し、
 * 別の購入が並行した場合もDBの行ロック内で利用期限を加算する。
 */
async function handleAlicePlusPassCheckoutPaid(
  session: Stripe.Checkout.Session,
  paidAt: string,
): Promise<void> {
  const metadata = session.metadata ?? {};
  const userId = metadata.user_id;
  const lineUserId = metadata.line_user_id;
  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : (session.payment_intent?.id ?? null);
  const planId = isLinePlusPassPlan(metadata.plan_id)
    ? metadata.plan_id
    : null;
  const plan = planId ? LINE_PLUS_PLANS[planId] : null;
  const accessDays = Number(metadata.access_days);
  const priceId = metadata.stripe_price_id;
  const expectedPriceId = planId ? linePlusPlanPriceId(planId) : null;

  if (
    !userId ||
    !lineUserId ||
    !paymentIntentId ||
    !planId ||
    !plan ||
    !priceId ||
    !expectedPriceId ||
    priceId !== expectedPriceId ||
    accessDays !== plan.accessDays ||
    session.amount_total !== plan.priceYen ||
    session.currency?.toLowerCase() !== "jpy"
  ) {
    // メタデータ欠落は再送しても回復しないため、手動救済用の通知を残して受領する。
    console.error(
      `[webhook/stripe] alice_plus_pass invalid metadata (acknowledged): ${session.id}`,
    );
    await sendSlackAlert("⚠️ alice_plus_pass: metadata不整合で受領のみ", {
      session_id: session.id,
      plan_id: metadata.plan_id ?? "missing",
      access_days: metadata.access_days ?? "missing",
      amount_total: session.amount_total ?? "missing",
      currency: session.currency ?? "missing",
    });
    return;
  }

  const customerId =
    typeof session.customer === "string"
      ? session.customer
      : (session.customer?.id ?? null);
  const { data, error } = await supabaseAdmin.rpc("grant_line_plus_time_pass", {
    p_user_id: userId,
    p_line_user_id: lineUserId,
    p_stripe_customer_id: customerId,
    p_stripe_checkout_session_id: session.id,
    p_stripe_payment_intent_id: paymentIntentId,
    p_plan_key: planId,
    p_stripe_price_id: priceId,
    p_access_days: accessDays,
    p_purchased_at: paidAt,
  });
  if (error) {
    throw new Error(`[alice_plus_pass] grant failed: ${error.message}`);
  }

  const grant = Array.isArray(data) ? data[0] : data;
  const wasGranted = grant?.was_granted === true;
  const expiresAt =
    typeof grant?.expires_at === "string" ? grant.expires_at : null;

  await recordLineEvent({
    eventName: "line_plus_pass_purchased",
    id: purchaseEventId("line_plus_pass_purchased", session.id),
    metadata: {
      plan_id: planId,
      access_days: accessDays,
      expires_at: expiresAt,
      amount_total: session.amount_total ?? null,
      currency: session.currency ?? "jpy",
    },
  });

  // RPCが既存セッションを返したStripe再送で、歓迎通知を重複させない。
  if (!wasGranted) return;
  try {
    await pushLineMessages(lineUserId, [
      {
        type: "text",
        text: [
          `${plan.label}へようこそ🎉 Plusのぜんぶが使えます。`,
          "・恋愛運・友達運・勉強運の深掘り占い",
          "・タロット占い",
          "・無料枠を超えてたっぷりおしゃべり",
          "",
          `自動更新はありません。${expiresAt ? `利用期限は${new Date(expiresAt).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" })}までです。` : ""}`,
        ].join("\n"),
        quickReply: quickReplies("タロット占い", "恋愛運", "友達運", "勉強運"),
      },
    ]);
  } catch (caught) {
    console.error("[webhook/stripe] alice_plus_pass welcome push failed", {
      message: caught instanceof Error ? caught.message : String(caught),
    });
  }
}

/**
 * 旧Alice Plus 1週間パス (買い切り¥480) の権利付与。
 * サブスクではないので Stripe 同期はなく、line_plus_subscriptions に
 * status='week_pass' + current_period_end (購入から7日) の行を書くだけ。
 * 判定は hasActiveLinePlus が期限つきで見る。期限切れ後の後始末は不要。
 */
async function handleAlicePlusWeekCheckoutPaid(
  session: Stripe.Checkout.Session,
  paidAt: string,
): Promise<void> {
  const metadata = session.metadata ?? {};
  const userId = metadata.user_id;
  const lineUserId = metadata.line_user_id;
  if (!userId || !lineUserId) {
    // リトライしても直らない毒。200 で受領し Slack で手動対応に回す。
    console.error(
      `[webhook/stripe] alice_plus_week missing metadata (acknowledged): ${session.id}`,
    );
    await sendSlackAlert("⚠️ alice_plus_week: metadata不足で受領のみ", {
      session_id: session.id,
    });
    return;
  }

  const customerId =
    typeof session.customer === "string"
      ? session.customer
      : (session.customer?.id ?? null);
  const { error } = await supabaseAdmin.from("line_plus_subscriptions").upsert(
    {
      stripe_subscription_id: `week-${session.id}`,
      stripe_customer_id: customerId,
      user_id: userId,
      line_user_id: lineUserId,
      plan_key: "week",
      stripe_price_id: process.env.STRIPE_PRICE_ALICE_PLUS_WEEK ?? null,
      stripe_checkout_session_id: session.id,
      stripe_payment_intent_id:
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : (session.payment_intent?.id ?? null),
      access_days: 7,
      purchased_at: paidAt,
      status: "week_pass",
      current_period_end: new Date(
        new Date(paidAt).getTime() + 7 * 24 * 60 * 60 * 1000,
      ).toISOString(),
      cancel_at_period_end: true,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "stripe_subscription_id" },
  );
  // upsert 失敗は 500 で Stripe に再送させる (権利付与の取りこぼし防止)
  if (error) {
    throw new Error(`[alice_plus_week] upsert failed: ${error.message}`);
  }

  await recordLineEvent({
    eventName: "line_plus_week_purchased",
    id: purchaseEventId("line_plus_week_purchased", session.id),
    metadata: {
      stripe_session_id: session.id,
      user_id: userId,
      line_user_id: lineUserId,
      amount_total: session.amount_total ?? null,
    },
  });

  // push は best effort。失敗しても購入自体は成立している
  try {
    await pushLineMessages(lineUserId, [
      {
        type: "text",
        text: [
          "1週間パスへようこそ🎉 今日から7日間、Plusのぜんぶが使えます。",
          "・恋愛運・友達運・勉強運の深掘り占い",
          "・タロット占い",
          "・無料枠を超えてたっぷりおしゃべり",
          "",
          "自動更新はないので、期限が来たらそのまま無料プランに戻ります。安心してたっぷり遊んでくださいね🌙",
        ].join("\n"),
        quickReply: quickReplies("タロット占い", "恋愛運", "友達運", "勉強運"),
      },
    ]);
  } catch (caught) {
    console.error("[webhook/stripe] alice_plus_week welcome push failed", {
      message: caught instanceof Error ? caught.message : String(caught),
    });
  }
}

/**
 * Alice Plus 無期限プラン (買い切り¥9,800) の権利付与。
 * status='lifetime' の行を書くだけ (期限なし・ACTIVE_STATUSES に含まれるので
 * hasActiveLinePlus がそのまま通す)。ポータル管理対象外なので解約系の同期もない。
 */
async function handleAlicePlusLifetimeCheckoutPaid(
  session: Stripe.Checkout.Session,
  paidAt: string,
): Promise<void> {
  const metadata = session.metadata ?? {};
  const userId = metadata.user_id;
  const lineUserId = metadata.line_user_id;
  if (!userId || !lineUserId) {
    // リトライしても直らない毒。200 で受領し Slack で手動対応に回す。
    console.error(
      `[webhook/stripe] alice_plus_lifetime missing metadata (acknowledged): ${session.id}`,
    );
    await sendSlackAlert("⚠️ alice_plus_lifetime: metadata不足で受領のみ", {
      session_id: session.id,
    });
    return;
  }

  const customerId =
    typeof session.customer === "string"
      ? session.customer
      : (session.customer?.id ?? null);
  const { error } = await supabaseAdmin.from("line_plus_subscriptions").upsert(
    {
      stripe_subscription_id: `lifetime-${session.id}`,
      stripe_customer_id: customerId,
      user_id: userId,
      line_user_id: lineUserId,
      plan_key: "lifetime",
      stripe_price_id: process.env.STRIPE_PRICE_ALICE_PLUS_LIFETIME ?? null,
      stripe_checkout_session_id: session.id,
      stripe_payment_intent_id:
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : (session.payment_intent?.id ?? null),
      purchased_at: paidAt,
      status: "lifetime",
      current_period_end: null,
      cancel_at_period_end: false,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "stripe_subscription_id" },
  );
  // upsert 失敗は 500 で Stripe に再送させる (権利付与の取りこぼし防止)
  if (error) {
    throw new Error(`[alice_plus_lifetime] upsert failed: ${error.message}`);
  }

  await recordLineEvent({
    eventName: "line_plus_lifetime_purchased",
    id: purchaseEventId("line_plus_lifetime_purchased", session.id),
    metadata: {
      stripe_session_id: session.id,
      user_id: userId,
      line_user_id: lineUserId,
      amount_total: session.amount_total ?? null,
    },
  });

  // push は best effort。失敗しても購入自体は成立している
  try {
    await pushLineMessages(lineUserId, [
      {
        type: "text",
        text: [
          "無期限プランへようこそ🎉 今日からずっと、Plusのぜんぶが使えます。",
          "・恋愛運・友達運・勉強運の深掘り占い",
          "・タロット占い",
          "・無料枠を超えてたっぷりおしゃべり",
          "",
          "もう期限も更新もありません。これからずっと、あなたのそばにいますね🌙",
        ].join("\n"),
        quickReply: quickReplies("タロット占い", "恋愛運", "友達運", "勉強運"),
      },
    ]);
  } catch (caught) {
    console.error("[webhook/stripe] alice_plus_lifetime welcome push failed", {
      message: caught instanceof Error ? caught.message : String(caught),
    });
  }
}

/**
 * customer.subscription.created/updated/deleted の同期。alice_plus 以外の
 * サブスク (将来の別商品) はここでは扱わず黙って無視する。
 */
async function syncLinePlusSubscription(
  subscription: Stripe.Subscription,
  context?: { checkoutSessionId?: string },
): Promise<void> {
  const metadata = subscription.metadata ?? {};
  if (metadata.product !== "alice_plus") return;
  const userId = metadata.user_id;
  const lineUserId = metadata.line_user_id;
  if (!userId || !lineUserId) {
    console.error(
      `[webhook/stripe] alice_plus subscription without metadata (acknowledged): ${subscription.id}`,
    );
    return;
  }

  // 解約系KPIの遷移検知用に直前の状態を読む (無ければ新規)
  const { data: prev } = await supabaseAdmin
    .from("line_plus_subscriptions")
    .select("status, cancel_at_period_end")
    .eq("stripe_subscription_id", subscription.id)
    .maybeSingle();

  // API 2025-03 (SDK v18+) で current_period_end は SubscriptionItem 側に移動した
  const firstItem = subscription.items?.data?.[0];
  const periodEndEpoch = firstItem?.current_period_end;
  const stripePriceId = firstItem?.price?.id ?? metadata.stripe_price_id ?? null;
  const planId = resolveSubscriptionPlanId({
    metadataPlanId: metadata.plan_id,
    stripePriceId,
  });
  if (!planId) {
    throw new Error(
      "[alice_plus] unsupported subscription price",
    );
  }
  // 期間末解約の予約。新しいAPIバージョン (2026-03 dahlia 系) では Portal 解約が
  // cancel_at_period_end でなく cancel_at (解約予定日時) で表現されるため両方を見る。
  // 実測: 2026-09-02 の課金実機テストで cancel_at_period_end=false のまま届いた
  const cancelScheduled =
    Boolean(subscription.cancel_at_period_end) || subscription.cancel_at != null;
  const { error } = await supabaseAdmin.from("line_plus_subscriptions").upsert(
    {
      stripe_subscription_id: subscription.id,
      stripe_customer_id:
        typeof subscription.customer === "string"
          ? subscription.customer
          : (subscription.customer?.id ?? null),
      user_id: userId,
      line_user_id: lineUserId,
      plan_key: planId,
      stripe_price_id: stripePriceId,
      ...(context?.checkoutSessionId
        ? { stripe_checkout_session_id: context.checkoutSessionId }
        : {}),
      status: subscription.status,
      current_period_end: periodEndEpoch
        ? new Date(periodEndEpoch * 1000).toISOString()
        : null,
      cancel_at_period_end: cancelScheduled,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "stripe_subscription_id" },
  );
  // 失敗は 500 → Stripe 再送で回復させる (状態ズレを残さない)
  if (error) {
    throw new Error(`[alice_plus] subscription sync failed: ${error.message}`);
  }

  // 期間末解約の予約 (解約→再開→再解約は cancel_at が変わるので別イベントになる)
  if (cancelScheduled && !prev?.cancel_at_period_end) {
    await recordLineEvent({
      eventName: "line_plus_cancel_scheduled",
      id: purchaseEventId(
        "line_plus_cancel_scheduled",
        `${subscription.id}:${subscription.cancel_at ?? ""}`,
      ),
      metadata: {
        plan_id: planId,
        cancel_at: subscription.cancel_at ?? null,
      },
    });
  }
  // サブスク終了 (期間満了 or 即時解約)
  if (subscription.status === "canceled" && prev?.status !== "canceled") {
    await recordLineEvent({
      eventName: "line_plus_canceled",
      id: purchaseEventId("line_plus_canceled", subscription.id),
      metadata: {
        plan_id: planId,
      },
    });
    // 無料に戻った人へのお別れ+おかえり導線 (best effort)
    try {
      const hasOtherPlusAccess = await hasActiveLinePlus(userId);
      await pushLineMessages(lineUserId, [
        {
          type: "text",
          text: hasOtherPlusAccess
            ? [
                "Alice Plusのサブスクが終了しました。",
                "ほかの有効なPlus利用期間が残っているため、その期限までは引き続きPlusを使えます。",
              ].join("\n")
            : [
                "Alice Plusのご利用、ありがとうございました。",
                `無料のおしゃべりは全期間で${lineFreeTotalLimit()}通まで。「今日の占い」は、これからも毎日楽しめますからね。`,
                "また無料枠を気にせずたっぷり話したくなったら、いつでも「プラン」って送ってください。",
              ].join("\n"),
          quickReply: quickReplies("今日の占い", "プラン"),
        },
      ]);
    } catch (caught) {
      console.error("[webhook/stripe] alice_plus farewell push failed", {
        message: caught instanceof Error ? caught.message : String(caught),
      });
    }
  }
}

async function handleCheckoutPaid(
  session: Stripe.Checkout.Session,
  paidAt: string,
): Promise<void> {
  const metadata = session.metadata ?? {};
  // guest 決済では user_id が空。"" は null 扱いにする。
  const userId =
    typeof metadata.user_id === "string" && metadata.user_id.length > 0
      ? metadata.user_id
      : null;

  // フルアクセス(全解放): guest 対応。user_id が無くても Stripe 確定 email で紐付ける。
  //   email backfill / プレースホルダー作成も含めて grantFullAccessByEmailOrId が担う。
  // 新商品: 運命の設計図 (unmei)
  if (metadata.product === "unmei") {
    // guest 対応で email で紐付け。unmei フラグを立て、natal_readings プレースホルダを挿入。
    await grantUnmeiByEmailOrId(session, userId);
    const linkedUserId = userId ?? (await resolveUserIdForSession(session));
    if (!linkedUserId) {
      throw new Error(`[unmei] linked user missing for ${session.id}`);
    }
    await recordUnmeiPayment(session, linkedUserId, "unmei", paidAt);
    await persistPurchaseLocale(session, linkedUserId);
    await recordUnmeiPurchaseEventOnce(
      "unmei_purchase_complete",
      session,
      linkedUserId,
      paidAt,
    );
    await queueServerPurchaseConversions({
      session,
      userId: linkedUserId,
      product: "unmei",
      paidAt,
    });
    // AI 生成 (〜100秒超) は応答後に after() で実行する。同期 await だと maxDuration を
    // 超えて webhook 全体がタイムアウトし、Stripe が翌日まで再送し続けていた (2026-08-08)。
    // after() が失敗しても /unmei ページ側の /api/unmei/generate キックで回復できる。
    after(() =>
      triggerUnmeiGeneration(
        linkedUserId,
        purchaseLocale(session),
      ),
    );
    await sendDetailedReportEmailBestEffort(session, userId);
    return;
  }

  // アップグレード (¥400): user 専用経路。userId が必須で既に full_access を持っていることを確認してから付与。
  if (metadata.product === "unmei_upgrade") {
    // 前提(user_id 有り・full_access 保有)を満たさないセッションは、Stripe が何度リトライしても
    // 解消しない「毒(poison)」。500 で無限リトライさせず 200 で受領し、Slack 通知で手動対応に回す。
    // (hasFullAccess の DB エラーは throw されて 500 → transient リトライ。これは正しい挙動として温存)
    if (!userId) {
      console.error(`[webhook/stripe] unmei_upgrade without user_id (acknowledged): ${session.id}`);
      await sendSlackAlert("⚠️ unmei_upgrade: user_id 無しで受領のみ", { session_id: session.id });
      return;
    }
    const { hasFullAccess } = await import("@/lib/entitlements");
    const ok = await hasFullAccess(userId);
    if (!ok) {
      console.error(
        `[webhook/stripe] unmei_upgrade ineligible user ${userId} (acknowledged): ${session.id}`,
      );
      await sendSlackAlert("⚠️ unmei_upgrade: 対象外ユーザーで受領のみ", {
        user_id: userId,
        session_id: session.id,
      });
      return;
    }
    await grantUnmeiToUserId(userId);
    await recordUnmeiPayment(session, userId, "unmei_upgrade", paidAt);
    await persistPurchaseLocale(session, userId);
    await recordUnmeiPurchaseEventOnce(
      "unmei_upgrade_complete",
      session,
      userId,
      paidAt,
    );
    await queueServerPurchaseConversions({
      session,
      userId,
      product: "unmei_upgrade",
      paidAt,
    });
    // 基本購入と同じく、AI 生成は応答後に回して webhook を即 200 で返す。
    after(() =>
      triggerUnmeiGeneration(
        userId,
        purchaseLocale(session),
      ),
    );
    await sendDetailedReportEmailBestEffort(session, userId);
    return;
  }

  if (metadata.product === "premium_bundle") {
    const paymentUserId = await grantFullAccessByEmailOrId(session, userId);
    await grantUnmeiByEmailOrId(session, paymentUserId);
    await recordFullAccessPayment(
      session,
      paymentUserId,
      paidAt,
      "premium_bundle",
    );
    try {
      await grantHoshiyomiCreditsToTarget({
        userId: paymentUserId,
        sourceKey: `stripe:${session.id}`,
        targetTotal: hoshiyomiChatCreditTarget(
          "premium_bundle",
          session.metadata?.hoshiyomi_chat_policy,
        ),
      });
    } catch (error) {
      if (!isMissingHoshiyomiStore(error)) throw error;
      console.warn("[webhook/stripe] hoshiyomi migration pending", {
        stripe_session_id: session.id,
      });
    }
    await persistPurchaseLocale(session, paymentUserId);
    await recordPurchaseCompletedEvent(session, paymentUserId, paidAt);
    // Persist before acknowledging Stripe; the existing scheduled worker recovers interruptions.
    const fulfillmentId = await enqueueLineResultUpgrade(session, paymentUserId);
    if (fulfillmentId) after(() => processLineResultUpgrade(fulfillmentId));
    await queueServerPurchaseConversions({
      session,
      userId: paymentUserId,
      product: "premium_bundle",
      paidAt,
    });
    if (!isLineResultUpgradePurchase(session)) after(() =>
      triggerUnmeiGeneration(
        paymentUserId,
        purchaseLocale(session),
      ),
    );
    await sendDetailedReportEmailBestEffort(session, paymentUserId);
    return;
  }

  if (metadata.product === "full_access") {
    const paymentUserId = await grantFullAccessByEmailOrId(session, userId);
    const includesDestinyFeatures = purchaseIncludesDestinyFeatures(
      "full_access",
      session.metadata?.destiny_access_policy,
      session.metadata?.locale,
    );
    // 設計図 (unmei) とAI占い師チャットは独立に判定する。
    // 現行の日本版完全版は「設計図あり・Alice 30回答」。旧購入は記録済みの
    // policy に従い、購入時に約束した権利を維持する。
    const includesHoshiyomiChat = purchaseIncludesHoshiyomiChat(
      "full_access",
      session.metadata?.hoshiyomi_chat_policy,
    );
    const hoshiyomiChatCredits = hoshiyomiChatCreditTarget(
      "full_access",
      session.metadata?.hoshiyomi_chat_policy,
    );
    if (includesDestinyFeatures) {
      await grantUnmeiByEmailOrId(session, paymentUserId);
    }
    await recordFullAccessPayment(session, paymentUserId, paidAt);
    if (includesHoshiyomiChat) {
      try {
        await grantHoshiyomiCreditsToTarget({
          userId: paymentUserId,
          sourceKey: `stripe:${session.id}`,
          targetTotal: hoshiyomiChatCredits,
        });
      } catch (error) {
        if (!isMissingHoshiyomiStore(error)) throw error;
        console.warn("[webhook/stripe] hoshiyomi migration pending", {
          stripe_session_id: session.id,
        });
      }
    }
    await persistPurchaseLocale(session, paymentUserId);
    await recordPurchaseCompletedEvent(session, paymentUserId, paidAt);
    await queueServerPurchaseConversions({
      session,
      userId: paymentUserId,
      product: "full_access",
      paidAt,
    });
    if (includesDestinyFeatures) {
      after(() =>
        triggerUnmeiGeneration(
          paymentUserId,
          purchaseLocale(session),
        ),
      );
    }
    await sendDetailedReportEmailBestEffort(session, userId);
    return;
  }

  if (metadata.product === "self_report") {
    const paymentUserId = await resolveSelfReportUser(session, userId);
    await recordSelfReportPayment(session, paymentUserId, paidAt);
    await persistPurchaseLocale(session, paymentUserId);
    await recordPurchaseCompletedEvent(session, paymentUserId, paidAt);
    await queueServerPurchaseConversions({
      session,
      userId: paymentUserId,
      product: "self_report",
      paidAt,
    });
    await sendDetailedReportEmailBestEffort(session, paymentUserId);
    return;
  }

  // ここから先 (perception_unlock 等) は従来どおり user_id 必須。
  if (!userId) {
    throw new Error(
      `session.metadata.user_id missing for session ${session.id}`,
    );
  }

  // ★ Stripe が確定した email を users.email が空なら埋める (復元用)。
  await persistLoginEmailIfEmpty(userId, session);

  // Phase 1.5-α Day 12-C2: payment_kind 分岐
  // 'perception_unlock' = 評価 1 件ごと ¥500 解除 (新フロー、本 PR で追加)
  // 'tako_unlock' = 友達診断の隠しコンテンツ解放 (¥799 / 割引 ¥300, 2026-07-21 改定)
  // それ以外 (NULL / 'integrated_trisetsu') = 既存「真のトリセツ」フロー (本 PR で変更なし)
  if (metadata.payment_kind === "perception_unlock") {
    await handlePerceptionUnlockCompleted(session, userId, metadata, paidAt);
    await recordPurchaseCompletedEvent(session, userId, paidAt);
    await queueServerPurchaseConversions({
      session,
      userId,
      product: "perception_unlock",
      paidAt,
    });
    return;
  }
  if (metadata.payment_kind === "tako_unlock") {
    await handleTakoUnlockCompleted(session, userId, paidAt);
    await recordPurchaseCompletedEvent(session, userId, paidAt);
    await queueServerPurchaseConversions({
      session,
      userId,
      product: "tako_unlock",
      paidAt,
    });
    return;
  }
}

// ---------- tako_unlock 経路 (2026-07-20) ----------
// 友達診断 (/tako) の隠しコンテンツ解放。payment_history に
// payment_kind='tako_unlock' で INSERT するだけ (権限は hasTakoAccess が
// payment_history から導出する。users.plan は変更しない)。
// Idempotency: stripe_session_id UNIQUE で二重 Webhook を吸収。
async function handleTakoUnlockCompleted(
  session: Stripe.Checkout.Session,
  userId: string,
  paidAt: string,
): Promise<void> {
  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : (session.payment_intent?.id ?? null);

  const { error: upsertErr } = await supabaseAdmin
    .from("payment_history")
    .upsert(
      {
        user_id: userId,
        payment_kind: "tako_unlock" as const,
        stripe_session_id: session.id,
        stripe_payment_intent_id: paymentIntentId,
        amount_jpy: session.amount_total ?? 799,
        currency: session.currency ?? "jpy",
        status: "completed" as const,
        paid_at: paidAt,
        metadata: {
          payment_kind: "tako_unlock",
          discounted: session.metadata?.discounted ?? "0",
          paywall_version: session.metadata?.paywall_version ?? "legacy",
          placement: session.metadata?.paywall_placement ?? "unknown",
          source: normalizePaywallSource(session.metadata?.paywall_source),
        },
      },
      { onConflict: "stripe_session_id", ignoreDuplicates: true },
    );

  if (upsertErr) {
    // 23505 = idx_payment_tako_unlock_once (同一 user の tako_unlock completed は
    // 1 行まで) 違反。2 タブ同時 Checkout 等で 2 本目の決済が完了したケースで、
    // Stripe が何度リトライしても解消しない毒イベント。500 で無限リトライさせず
    // 200 で受領し、Slack 通知で手動返金に回す (1 本目の記録と権限は有効なまま)。
    if (upsertErr.code === "23505") {
      console.error("[webhook/stripe] tako_unlock duplicate purchase (acknowledged)", {
        session_id: session.id,
        user_id: userId,
      });
      await sendSlackAlert("🚨 tako_unlock 二重課金を検知 (要・手動返金)", {
        user_id: userId,
        session_id: session.id,
        amount: session.amount_total ?? "unknown",
      });
      return;
    }
    throw new Error(
      `[tako_unlock] payment_history upsert failed: ${upsertErr.message}`,
    );
  }

  console.log("[webhook/stripe] tako_unlock completed", {
    session_id: session.id,
    user_id: userId,
    amount: session.amount_total,
  });
}

// grant unmei (運命の設計図) の付与: email または userId に紐付けて users.unmei=true + plan='full'
async function grantUnmeiByEmailOrId(
  session: Stripe.Checkout.Session,
  userId: string | null,
): Promise<void> {
  const email =
    normalizeEmail(session.customer_details?.email) ??
    normalizeEmail(session.customer_email) ??
    normalizeEmail(session.metadata?.email);
  const nowIso = new Date().toISOString();
  let linked = false;

  if (email) {
    const { data, error } = await supabaseAdmin
      .from("users")
      .update({ unmei: true, plan: "full" })
      .eq("email", email)
      .select("id");
    if (error) {
      throw new Error(`[unmei] email link failed: ${error.message}`);
    }
    if (data && data.length > 0) {
      linked = true;
      await supabaseAdmin.from("users").update({ unmei: true, unmei_at: nowIso }).eq("email", email).is("unmei_at", null);
    }
  }

  if (userId) {
    const { error } = await supabaseAdmin.from("users").update({ unmei: true, plan: "full" }).eq("id", userId);
    if (error) {
      throw new Error(`[unmei] id link failed: ${error.message}`);
    }
    linked = true;
    await supabaseAdmin.from("users").update({ unmei: true, unmei_at: nowIso }).eq("id", userId).is("unmei_at", null);
    // email backfill (full_access と同じ): 匿名セッション購入 (未診断チャット決済) の行に
    // Stripe 確定 email を埋め、Cookie を失ってもマジックリンクで復元できるようにする。
    if (email) {
      await supabaseAdmin.from("users").update({ email }).eq("id", userId).is("email", null);
    }
  }

  if (!linked) {
    if (!email) {
      throw new Error(`[unmei] no email and no user_id for session ${session.id}`);
    }
    const { error } = await supabaseAdmin.from("users").insert({
      email,
      unmei: true,
      plan: "full",
      unmei_at: nowIso,
      owner_token: guestToken(16),
      invite_code: guestToken(8),
      type_id: classifyType(PLACEHOLDER_SCORES),
      scores: PLACEHOLDER_SCORES,
    });
    if (error) {
      throw new Error(`[unmei] guest user create failed: ${error.message}`);
    }
  }

  // ensure natal_readings placeholder exists for the user(s) linked (upsert by user id where possible)
  try {
    // find affected user ids: prefer userId then email
    let rows: { id: string }[] = [];
    if (userId) {
      rows = [{ id: userId }];
    } else if (email) {
      const { data } = await supabaseAdmin.from("users").select("id").eq("email", email);
      rows = (data as Array<{ id: string }> | null | undefined) ?? [];
    }
    for (const r of rows) {
      // Webhook再配信でready済み鑑定をpendingへ戻さない。行が無い場合だけ作る。
      const { error } = await supabaseAdmin
        .from("natal_readings")
        .upsert(
          {
            user_id: r.id,
            reading: {},
            model: "pending",
            generated_at: new Date().toISOString(),
          },
          { onConflict: "user_id", ignoreDuplicates: true },
        );
      if (error) throw error;
    }
  } catch (e) {
    console.error("[unmei] natal_readings placeholder upsert failed:", e);
  }

  // メールアドレスは記録に残さない (Workers Logs に7日残るため)。有無だけ。
  console.log("[webhook/stripe] unmei granted", { user_id: userId ?? "(guest)", has_email: !!email });
}

async function grantUnmeiToUserId(userId: string): Promise<void> {
  const nowIso = new Date().toISOString();
  const { error } = await supabaseAdmin.from("users").update({ unmei: true, plan: "full", unmei_at: nowIso }).eq("id", userId);
  if (error) throw new Error(`[unmei] grant to user failed: ${error.message}`);
  // 行が無い場合だけplaceholderを作る。再配信で生成済み鑑定を破壊しない。
  const { error: readingError } = await supabaseAdmin
    .from("natal_readings")
    .upsert(
      {
        user_id: userId,
        reading: {},
        model: "pending",
        generated_at: new Date().toISOString(),
      },
      { onConflict: "user_id", ignoreDuplicates: true },
    );
  if (readingError) {
    throw new Error(`[unmei] natal reading placeholder failed: ${readingError.message}`);
  }
}

// 鑑定生成トリガー (非致命)。
// entitlement 付与は既に完了しているため、生成の失敗で Webhook を 500 にしない
// (500 だと Stripe が Webhook 全体をリトライし、二重メール等の副作用が出る)。
//   - 出生データ未入力 (skipped) → 正常な待機状態。natal_readings は pending のまま。
//     ユーザーが /unmei で出生データを入力した時点で生成が走る。
//   - 生成中の例外 (error / throw) → Slack 通知のみ。/unmei 側が pending を検知して
//     再生成をトリガーし、60 秒でタイムアウト表示に切り替えるため無限ローディングにならない。
async function triggerUnmeiGeneration(
  userId: string,
  locale: PurchaseLocale = "ja",
): Promise<void> {
  try {
    // Big Five スコア + 32タイプ称号を解決してプロンプト入力に渡す。
    const { resolveUnmeiPromptInputs } = await import("@/lib/unmei/prompt-inputs");
    const promptInputs = await resolveUnmeiPromptInputs(supabaseAdmin, userId, locale);

    const result = await runForUser(supabaseAdmin, userId, {
      ...promptInputs,
      locale,
    });
    if (result && "skipped" in result) {
      // no_birth_profile(出生データ未入力) / chart_not_ready(エフェメリス未計算)
      // いずれも正常な待機状態。natal_readings は pending のまま。
      console.log(
        `[webhook/stripe] unmei generation deferred (${result.skipped}):`,
        userId,
      );
      return;
    }
    if (result && "error" in result) {
      console.error("[webhook/stripe] unmei generation error (non-fatal):", result.error);
      await sendSlackAlert("⚠️ unmei鑑定生成に失敗 (webhook・非致命)", {
        user_id: userId,
        error: String(result.error),
      });
    }
  } catch (err) {
    console.error("[webhook/stripe] unmei generation threw (non-fatal):", err);
    await sendSlackAlert("⚠️ unmei鑑定生成が例外 (webhook・非致命)", {
      user_id: userId,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

// ---------- checkout.session.async_payment_failed ----------
// 遅延決済が失敗した場合は権限を付与しない。Stripe Dashboard にも記録されるが、
// 運営側で追跡できるよう session 単位でログと Slack アラートを残す。
async function handleCheckoutAsyncPaymentFailed(
  session: Stripe.Checkout.Session,
): Promise<void> {
  console.warn("[webhook/stripe] checkout.session.async_payment_failed", {
    session_id: session.id,
    payment_status: session.payment_status,
    payment_intent:
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : session.payment_intent?.id,
  });
  await sendSlackAlert("⚠️ Stripe checkout.session.async_payment_failed", {
    session_id: session.id,
    payment_status: session.payment_status,
    payment_intent:
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : (session.payment_intent?.id ?? "unknown"),
  });
}

// ---------- Phase 1.5-α Day 12-C2: perception_unlock 経路 ----------
// 評価 1 件ごとに ¥500 で解除する Stripe Checkout 完了処理。
// payment_history に perception_id + payment_kind='perception_unlock' で INSERT するだけ、
// integrated_trisetsu (AI 統合トリセツ) は生成しない (別経路)。
//
// Idempotency:
//   - stripe_session_id UNIQUE で二重 Webhook を防ぐ (upsert ignoreDuplicates)
//   - perception_id 部分 UNIQUE (migration day12-c2) で同一 perception への二重 completed
//     を DB レベル防止 (アプリ層は /api/checkout/create-perception-unlock-session で
//     事前 SELECT 拒否)
async function handlePerceptionUnlockCompleted(
  session: Stripe.Checkout.Session,
  userId: string,
  metadata: Record<string, string>,
  paidAt: string,
): Promise<void> {
  const perceptionId = metadata.perception_id;
  if (!perceptionId) {
    throw new Error(
      `session.metadata.perception_id missing for perception_unlock session ${session.id}`,
    );
  }

  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : (session.payment_intent?.id ?? null);

  const paymentRecord = {
    user_id: userId,
    perception_id: perceptionId,
    payment_kind: "perception_unlock" as const,
    stripe_session_id: session.id,
    stripe_payment_intent_id: paymentIntentId,
    amount_jpy: session.amount_total ?? 500,
    currency: session.currency ?? "jpy",
    status: "completed" as const,
    paid_at: paidAt,
    metadata: {
      perception_id: perceptionId,
      payment_kind: "perception_unlock",
      paywall_version: session.metadata?.paywall_version ?? "legacy",
      placement: session.metadata?.paywall_placement ?? "unknown",
      source: normalizePaywallSource(session.metadata?.paywall_source),
    },
  };

  const { error: upsertErr } = await supabaseAdmin
    .from("payment_history")
    .upsert(paymentRecord, {
      onConflict: "stripe_session_id",
      ignoreDuplicates: true,
    });

  if (upsertErr) {
    // 部分 UNIQUE 違反 (二重 unlock 試行) も含めて throw → Stripe にリトライさせる
    // ただし二重 unlock は アプリ層で 409 拒否済のため、ここに来るのは race のみ
    throw new Error(
      `[perception_unlock] payment_history upsert failed: ${upsertErr.message}`,
    );
  }

  console.log("[webhook/stripe] perception_unlock completed", {
    session_id: session.id,
    user_id: userId,
    perception_id: perceptionId,
  });
}

// ---------- payment_intent.payment_failed ----------
async function handlePaymentFailed(
  intent: Stripe.PaymentIntent,
): Promise<void> {
  // 決済失敗は payment_history を作らない (payment は未成立)。
  // Stripe Dashboard で Failed payments として記録される。
  // アプリ側では Slack アラートで運営者に通知し、頻発するようなら対応。
  console.warn("[webhook/stripe] payment_intent.payment_failed", {
    intent_id: intent.id,
    amount: intent.amount,
    last_payment_error: intent.last_payment_error?.message,
  });
  await sendSlackAlert("⚠️ Stripe payment_intent.payment_failed", {
    intent_id: intent.id,
    amount: intent.amount,
    error_code: intent.last_payment_error?.code,
    error_message: intent.last_payment_error?.message ?? "unknown",
  });
}

// Stripe sends charge.refunded for both full and partial refunds. Store the exact
// refunded amount so dashboard revenue is net of refunds; only a full refund moves
// the legacy status enum to "refunded".
//
// payment_kind では絞らない: tako_unlock / perception_unlock の返金も同じ
// payment_intent_id で payment_history に記録される (以前は full_access 限定で、
// それ以外の返金が 0 行更新 → throw → Stripe が最大 3 日再送し続ける毒イベントだった)。
type RefundedPaymentRow = {
  id: string;
  user_id: string;
  stripe_session_id: string;
  payment_kind: string | null;
  status: string;
};

type ActiveCoursePaymentRow = Omit<
  AccessPaymentRow,
  "metadata" | "payment_kind"
> & {
  payment_kind: AccessPaymentRow["payment_kind"] | "unmei" | "unmei_upgrade";
  stripe_session_id: string;
  stripe_payment_intent_id: string | null;
  currency: string;
  metadata: {
    upgrade_from?: unknown;
    locale?: unknown;
    destiny_access_policy?: unknown;
    hoshiyomi_chat_policy?: unknown;
    friend_access_policy?: unknown;
    aisho_access_policy?: unknown;
  } | null;
};

async function relatedUserIdsForRefund(
  payment: RefundedPaymentRow,
): Promise<{ email: string | null; ids: string[] }> {
  const { data: user, error: userError } = await supabaseAdmin
    .from("users")
    .select("email")
    .eq("id", payment.user_id)
    .maybeSingle();
  if (userError) {
    throw new Error(`[refund] user lookup failed: ${userError.message}`);
  }
  const email = normalizeEmail(user?.email);
  if (!email) return { email: null, ids: [payment.user_id] };

  const { data: related, error: relatedError } = await supabaseAdmin
    .from("users")
    .select("id")
    .eq("email", email)
    .limit(50);
  if (relatedError) {
    throw new Error(`[refund] related user lookup failed: ${relatedError.message}`);
  }
  const ids = (related ?? []).map((row) => row.id as string);
  if (!ids.includes(payment.user_id)) ids.push(payment.user_id);
  return { email, ids };
}

async function refundInvalidDependentPurchases(
  cause: RefundedPaymentRow,
  rows: ActiveCoursePaymentRow[],
): Promise<void> {
  if (rows.length === 0) return;
  const stripe = getStripe();
  if (!stripe) throw new Error("[refund] Stripe is not configured");

  for (const row of rows) {
    let paymentIntentId = row.stripe_payment_intent_id;
    if (!paymentIntentId) {
      const session = await stripe.checkout.sessions.retrieve(
        row.stripe_session_id,
      );
      paymentIntentId =
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : (session.payment_intent?.id ?? null);
    }
    if (!paymentIntentId) {
      await sendSlackAlert("⚠️ 差額購入の連鎖返金にPaymentIntentがありません", {
        cause_payment_id: cause.id,
        dependent_payment_id: row.id,
        stripe_session_id: row.stripe_session_id,
      });
      throw new Error(
        `[refund] dependent payment intent missing: ${row.stripe_session_id}`,
      );
    }

    await stripe.refunds.create(
      { payment_intent: paymentIntentId },
      { idempotencyKey: `dependent-refund:${cause.id}:${row.id}` },
    );

    if (
      row.payment_kind === "full_access" ||
      row.payment_kind === "premium_bundle"
    ) {
      try {
        await revokeHoshiyomiCredits(`stripe:${row.stripe_session_id}`);
      } catch (error) {
        if (!isMissingHoshiyomiStore(error)) throw error;
      }
    }

    await sendSlackAlert("ℹ️ 前提商品返金に伴う差額購入の自動返金", {
      cause_payment_id: cause.id,
      dependent_payment_id: row.id,
      payment_kind: row.payment_kind,
      stripe_session_id: row.stripe_session_id,
    });
  }
}

async function recomputeAccessAfterFullRefund(
  payment: RefundedPaymentRow,
): Promise<void> {
  const accessKinds = [
    "self_report",
    "full_access",
    "premium_bundle",
    "unmei",
    "unmei_upgrade",
  ];
  if (!payment.payment_kind || !accessKinds.includes(payment.payment_kind)) {
    return;
  }

  const { email, ids: relatedIds } = await relatedUserIdsForRefund(payment);

  const { data: remaining, error: remainingError } = await supabaseAdmin
    .from("payment_history")
    .select(
      "id, user_id, stripe_session_id, stripe_payment_intent_id, payment_kind, currency, metadata, paid_at",
    )
    .in("user_id", relatedIds)
    .eq("status", "completed")
    .in("payment_kind", accessKinds)
    .order("paid_at", { ascending: true, nullsFirst: true })
    .order("created_at", { ascending: true });
  if (remainingError) {
    throw new Error(`[refund] remaining entitlement check failed: ${remainingError.message}`);
  }
  const remainingRows = (remaining ?? []) as ActiveCoursePaymentRow[];
  const courseRows = remainingRows.filter(
    (
      row,
    ): row is ActiveCoursePaymentRow & {
      payment_kind: AccessPaymentRow["payment_kind"];
    } =>
      row.payment_kind === "self_report" ||
      row.payment_kind === "full_access" ||
      row.payment_kind === "premium_bundle",
  );
  const validCourseRows = validAccessPaymentRows(
    courseRows,
  ) as (ActiveCoursePaymentRow & {
    payment_kind: AccessPaymentRow["payment_kind"];
  })[];
  const validIds = new Set(validCourseRows.map((row) => row.id));
  const refundedPrerequisite =
    payment.payment_kind === "self_report"
      ? "self_report"
      : payment.payment_kind === "full_access"
        ? "full_access"
        : null;
  const invalidDependents = courseRows.filter((row) => {
    const prerequisite = row.metadata?.upgrade_from;
    return (
      refundedPrerequisite !== null &&
      !validIds.has(row.id) &&
      prerequisite === refundedPrerequisite
    );
  });
  await refundInvalidDependentPurchases(payment, invalidDependents);

  const legacyUnmeiRows = remainingRows.filter(
    (row) =>
      row.payment_kind === "unmei" || row.payment_kind === "unmei_upgrade",
  );
  const hasFull =
    legacyUnmeiRows.length > 0 ||
    validCourseRows.some(
      (row) =>
        row.payment_kind === "full_access" ||
        row.payment_kind === "premium_bundle",
    );
  const hasUnmei = legacyUnmeiRows.length > 0 || validCourseRows.some(
    (row) =>
      purchaseIncludesDestinyFeatures(
        row.payment_kind,
        row.metadata?.destiny_access_policy,
        row.metadata?.locale,
      ),
  );

  const target = supabaseAdmin.from("users").update({
    plan: hasFull ? "full" : "free",
    unmei: hasUnmei,
    ...(!hasFull ? { full_access_at: null } : {}),
    ...(!hasUnmei ? { unmei_at: null } : {}),
  });
  const { error: updateError } = email
    ? await target.eq("email", email)
    : await target.eq("id", payment.user_id);
  if (updateError) {
    throw new Error(`[refund] entitlement revocation failed: ${updateError.message}`);
  }

  console.log("[webhook/stripe] access recomputed after refund", {
    payment_id: payment.id,
    payment_kind: payment.payment_kind,
    related_users: relatedIds.length,
    has_full: hasFull,
    has_unmei: hasUnmei,
    invalid_dependents_refunded: invalidDependents.length,
  });

  // 上位商品の返金後に下位の有効な購入が残る場合、その保証回数まで復元する。
  try {
    await ensureHoshiyomiCreditsFromPurchase(payment.user_id);
  } catch (error) {
    if (!isMissingHoshiyomiStore(error)) throw error;
  }
}

/**
 * Stripeの新APIでChargeからInvoiceへの直接参照がないため、Invoice Paymentを
 * PaymentIntent IDで逆引きする。返金自体でサブスク権利は剥奪せず、
 * customer.subscription.* の状態を権利の正本にする。
 */
async function acknowledgeAlicePlusSubscriptionRefund(input: {
  charge: Stripe.Charge;
  paymentIntentId: string;
  refundedAt: string;
}): Promise<boolean> {
  const stripe = getStripe();
  if (!stripe) {
    throw new Error("[alice_plus] Stripe unavailable during refund lookup");
  }

  const invoicePayments = await stripe.invoicePayments.list({
    payment: {
      type: "payment_intent",
      payment_intent: input.paymentIntentId,
    },
    expand: ["data.invoice"],
    limit: 1,
  });
  const invoiceRef = invoicePayments.data[0]?.invoice;
  if (!invoiceRef) return false;

  const resolvedInvoice =
    typeof invoiceRef === "string"
      ? await stripe.invoices.retrieve(invoiceRef)
      : invoiceRef;
  if (!("parent" in resolvedInvoice)) return false;

  const subscriptionRef =
    resolvedInvoice.parent?.subscription_details?.subscription;
  const subscriptionId =
    typeof subscriptionRef === "string"
      ? subscriptionRef
      : (subscriptionRef?.id ?? null);
  if (!subscriptionId) return false;

  const { data: plusSubscription, error } = await supabaseAdmin
    .from("line_plus_subscriptions")
    .select("user_id, line_user_id, plan_key, status")
    .eq("stripe_subscription_id", subscriptionId)
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new Error(
      `[alice_plus] subscription refund lookup failed: ${error.message}`,
    );
  }
  // subscription.createdより返金が先着した場合はfalseで返し、
  // 呼び出し元から500にしてStripe再送で回復する。
  if (!plusSubscription) return false;

  const fullyRefunded = input.charge.amount_refunded >= input.charge.amount;
  const eventName = fullyRefunded
    ? "line_plus_subscription_charge_refunded"
    : "line_plus_subscription_charge_partially_refunded";
  await recordLineEvent({
    eventName,
    id: purchaseEventId(
      eventName,
      `${input.charge.id}:${input.charge.amount_refunded}`,
    ),
    metadata: {
      plan_id: plusSubscription.plan_key,
      subscription_status: plusSubscription.status,
      amount: input.charge.amount,
      amount_refunded: input.charge.amount_refunded,
      currency: input.charge.currency,
      fully_refunded: fullyRefunded,
      refunded_at: input.refundedAt,
    },
  });
  return true;
}

async function handleChargeRefunded(
  charge: Stripe.Charge,
  refundedAt: string,
): Promise<void> {
  const paymentIntentId =
    typeof charge.payment_intent === "string"
      ? charge.payment_intent
      : charge.payment_intent?.id;
  if (!paymentIntentId) return;

  const fullyRefunded = charge.amount_refunded >= charge.amount;

  // Alice Plusの期間パスと旧無期限プランは一般商品のpayment_historyではなく、
  // line_plus_subscriptionsの行を権利源にしている。
  const { data: plusOneTime, error: plusOneTimeLookupError } = await supabaseAdmin
    .from("line_plus_subscriptions")
    .select("user_id, line_user_id, plan_key")
    .eq("stripe_payment_intent_id", paymentIntentId)
    .in("plan_key", ["day", "week", "month_pass", "lifetime"])
    .limit(1)
    .maybeSingle();
  if (plusOneTimeLookupError) {
    throw new Error(
      `[alice_plus] one-time refund lookup failed: ${plusOneTimeLookupError.message}`,
    );
  }

  // 新規販売終了済みの無期限プランも、全額返金時には既存権利を確実に外す。
  if (plusOneTime?.plan_key === "lifetime") {
    if (fullyRefunded) {
      const { error: lifetimeRefundError } = await supabaseAdmin
        .from("line_plus_subscriptions")
        .update({ status: "refunded", updated_at: refundedAt })
        .eq("stripe_payment_intent_id", paymentIntentId);
      if (lifetimeRefundError) {
        throw new Error(
          `[alice_plus_lifetime] refund revoke failed: ${lifetimeRefundError.message}`,
        );
      }
    }

    const eventName = fullyRefunded
      ? "line_plus_lifetime_refunded"
      : "line_plus_lifetime_partially_refunded";
    await recordLineEvent({
      eventName,
      id: purchaseEventId(
        eventName,
        `${charge.id}:${charge.amount_refunded}`,
      ),
      metadata: {
        amount: charge.amount,
        amount_refunded: charge.amount_refunded,
        fully_refunded: fullyRefunded,
      },
    });
    return;
  }

  if (plusOneTime) {
    if (fullyRefunded) {
      const { data: revoked, error: revokeError } = await supabaseAdmin.rpc(
        "revoke_line_plus_time_pass",
        {
          p_stripe_payment_intent_id: paymentIntentId,
          p_refunded_at: refundedAt,
        },
      );
      if (revokeError) {
        throw new Error(
          `[alice_plus_pass] refund revoke failed: ${revokeError.message}`,
        );
      }
      const result = Array.isArray(revoked) ? revoked[0] : revoked;
      if (result?.was_found !== true) {
        throw new Error(
          "[alice_plus_pass] refund row disappeared",
        );
      }
    }

    await recordLineEvent({
      eventName: fullyRefunded
        ? "line_plus_pass_refunded"
        : "line_plus_pass_partially_refunded",
      id: purchaseEventId(
        fullyRefunded
          ? "line_plus_pass_refunded"
          : "line_plus_pass_partially_refunded",
        `${charge.id}:${charge.amount_refunded}`,
      ),
      metadata: {
        plan_id: plusOneTime.plan_key,
        amount: charge.amount,
        amount_refunded: charge.amount_refunded,
        fully_refunded: fullyRefunded,
      },
    });
    return;
  }

  const { data, error } = await supabaseAdmin
    .from("payment_history")
    .update({
      amount_refunded_minor: charge.amount_refunded,
      status: fullyRefunded ? "refunded" : "completed",
      refunded_at: charge.amount_refunded > 0 ? refundedAt : null,
      updated_at: refundedAt,
    })
    .eq("stripe_payment_intent_id", paymentIntentId)
    .select("id, user_id, stripe_session_id, payment_kind, status");
  if (isCoreKpiPaymentSchemaPending(error)) {
    throw new Error(
      `[refund] payment schema is not ready for ${paymentIntentId}: ${error?.message ?? "unknown schema error"}`,
    );
  }
  if (error) {
    throw new Error(`[refund] refund update failed: ${error.message}`);
  }
  if (data && data.length > 0) {
    if (fullyRefunded) {
      for (const row of data as RefundedPaymentRow[]) {
        if (
          row.payment_kind === "full_access" ||
          row.payment_kind === "premium_bundle"
        ) {
          try {
            await revokeHoshiyomiCredits(`stripe:${row.stripe_session_id}`);
          } catch (error) {
            if (!isMissingHoshiyomiStore(error)) throw error;
            console.warn("[webhook/stripe] hoshiyomi migration pending on refund", {
              stripe_session_id: row.stripe_session_id,
            });
          }
        }
        await recomputeAccessAfterFullRefund(row);
      }
    }
    return;
  }

  if (
    await acknowledgeAlicePlusSubscriptionRefund({
      charge,
      paymentIntentId,
      refundedAt,
    })
  ) {
    return;
  }

  // 全商品を payment_history に保存するため、0行はcheckout webhookとの順序逆転か
  // 保存障害。受領済みにせず、購入行が入った後のStripe再送で返金を確実に反映する。
  throw new Error(
    `[refund] refund arrived before payment record: ${paymentIntentId}`,
  );
}
