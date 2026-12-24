import { measurementChoice } from "@/lib/third-party-measurement";
// Web完全版はIPの国で価格を決め、表示言語は商品説明と戻り先に使う。
// 購入済みコースとの差額とStripe Checkout Sessionはサーバで確定する。
//
// POST /api/checkout/create-full-access-session
//   - 認可: body.owner_token (秘密の capability URL のトークン) でその本人を解決。
//     Cookie wn_session は fallback。理由: /me/[token]・/tako/[token] は token だけで
//     閲覧でき Cookie 不在でも CTA が出る (別端末 / アプリ内ブラウザ / ITP で Cookie 消失)。
//     Cookie 必須だとスマホで 401 → 「うまく開けません」になり課金導線が死ぬ。
//     owner_token は解放対象=そのトークン本人なので、支払いで解放されるのも本人の分だけ。
//     (編集権限 isOwner は従来通り session のみ。ここは "支払って解放" のみで安全。)
//   - 二重課金防止: 商品ごとの entitlement を確認して 409 を返す。
//   - 完了は webhook の metadata.product
//     ('self_report' / 'full_access' / 'premium_bundle') で分岐する。
//   - 戻り値: { url }
//
// 既存の create-session / create-perception-unlock-session とは別エンドポイント。
// 金額はサーバ側の共通定数と Price/price_data で固定し、
// クライアントが見た価格は一致確認にだけ使い、請求額には使わない。

import { RESULT_UPGRADE_SCREEN_TEST_VERSION, resultUpgradeScreenFor } from "@/lib/result-upgrade-screen-test";
import { after, NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import type Stripe from "stripe";
import {
  checkoutCommerceDisclosureCookie,
  koreanCheckoutSubmitMessage,
} from "@/lib/checkout-commerce-disclosure";
import {
  consumeRateLimit,
  isSafeOpaqueToken,
  readJsonObject,
} from "@/lib/api-security";
import { normalizeResultUpgradeAnswers } from "@/lib/result-upgrade";
import { getSession } from "@/lib/session";
import { getLineResultUpgradeSession } from "@/lib/line-result-upgrade";
import {
  getAccessPurchaseEntitlements,
  hasFullAccess,
  hasSelfReportAccess,
} from "@/lib/entitlements";
import {
  accessProductPrice,
  accessPaywallVersionForLocale,
  AISHO_ACCESS_POLICY_FULL_INCLUDED,
  AISHO_ACCESS_POLICY_LITE_INCLUDED,
  AISHO_ACCESS_POLICY_PREMIUM_ONLY,
  DESTINY_ACCESS_POLICY_FULL_INCLUDED,
  DESTINY_ACCESS_POLICY_PREMIUM_ONLY_HOSHIYOMI_FULL,
  EMPTY_ACCESS_ENTITLEMENTS,
  EN_FULL_ACCESS_LIST_PRICE_USD_CENTS,
  EN_FULL_ACCESS_PRICE_USD_CENTS,
  FRIEND_ACCESS_POLICY_LITE_INCLUDED,
  FULL_ACCESS_LIST_PRICE_JPY,
  FULL_ACCESS_LIST_PRICE_KRW,
  FULL_ACCESS_PRICE_KRW,
  FULL_ACCESS_PRICE_JPY,
  isAccessProduct,
  isCurrentJapaneseAccessProduct,
  isCurrentKoreanAccessProduct,
  isThreeCoursePaywallVersion,
  HOSHIYOMI_CHAT_POLICY_FULL_ALL_INCLUDED,
  PREMIUM_BUNDLE_LIST_PRICE_JPY,
  PREMIUM_BUNDLE_PRICE_JPY,
  KO_RESULT_UPGRADE_OFFER_VERSION,
  KO_RESULT_UPGRADE_PRICE_KRW,
  JA_WEB_RESULT_UPGRADE_CHECKOUT,
  LINE_RESULT_UPGRADE_LIST_PRICE_JPY,
  LINE_RESULT_UPGRADE_COUPON_JPY,
  LINE_RESULT_UPGRADE_OFFER_VERSION,
  RESULT_UPGRADE_OFFER_VERSION,
  WEB_RESULT_UPGRADE_PRICE_DISPLAY_VERSION,
  RESULT_UPGRADE_PRICE_JPY,
  SELF_REPORT_LIST_PRICE_JPY,
  SELF_REPORT_PRICE_JPY,
  TAROT_ACCESS_POLICY_FULL_INCLUDED,
  TAROT_ACCESS_POLICY_FULL_ONLY,
  THREE_COURSE_PAYWALL_VERSION,
  type AccessEntitlements,
  type AccessProduct,
} from "@/lib/access-products";
import { allThirtyTwoTypeIds } from "@/lib/thirty-two-types";
import { getStripe, getFullAccessPriceId } from "@/lib/stripe-server";
import { checkOrigin } from "@/lib/origin-check";
import { supabaseAdmin } from "@/lib/supabase-server";
import {
  DIRECT_PAYWALL_SOURCE,
  normalizePaywallSource,
} from "@/lib/paywall-source";
import { checkoutKeyCopyAssignment } from "@/lib/checkout-key-copy-test";
import { checkoutImageAssignment } from "@/lib/checkout-image-test";
import { normalizeCheckoutAttemptId } from "@/lib/checkout-measurement";
import { checkoutUiAssignment, getCheckoutBaseUrl } from "@/lib/checkout-sheet";
import { signCheckoutCancellation } from "@/lib/checkout-cancel-signature";
import {
  fullAccessMarketForRequest,
  resolveFullAccessBuyer,
  resolveJaFullAccessPriceAssignment,
  type JaFullAccessPriceAssignment,
} from "@/lib/full-access-checkout-server";
import {
  FULL_ACCESS_PRICING as CHECKOUT_PRICING,
  FULL_ACCESS_REGION_OFFER_VERSION,
  fullAccessQuoteForMarket,
  jaFullAccessOfferForArm,
} from "@/lib/full-access-pricing";

type CheckoutLocale = "ja" | "ko" | "en" | "id";

export const runtime = "nodejs";
export const maxDuration = 30;

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

function normalizeAttributionId(
  value: unknown,
  maxLength = 500,
): string | null | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  if (
    !normalized ||
    normalized.length > maxLength ||
    /[\u0000-\u001f\u007f]/.test(normalized)
  ) {
    return null;
  }
  return normalized;
}

// 新カード公開前の画面がブラウザに残っていても、表示額より高く請求しないための
// 互換価格。新しい paywall_version のときだけ現行オファー価格を使う。
const LEGACY_JA_ACCESS_PRICES = {
  self_report: 499,
  full_access: 899,
  premium_bundle: 1290,
} as const satisfies Record<AccessProduct, number>;

function accessProductPriceForCheckout(
  locale: CheckoutLocale,
  product: AccessProduct,
  entitlements: AccessEntitlements,
  paywallVersion: string,
): number {
  if (locale !== "ja" || paywallVersion === THREE_COURSE_PAYWALL_VERSION) {
    return accessProductPrice(locale, product, entitlements);
  }
  if (product === "self_report") return LEGACY_JA_ACCESS_PRICES.self_report;
  if (product === "full_access") {
    return entitlements.selfReport
      ? LEGACY_JA_ACCESS_PRICES.full_access -
          LEGACY_JA_ACCESS_PRICES.self_report
      : LEGACY_JA_ACCESS_PRICES.full_access;
  }
  if (entitlements.full) return 400;
  if (entitlements.selfReport) {
    return (
      LEGACY_JA_ACCESS_PRICES.premium_bundle -
      LEGACY_JA_ACCESS_PRICES.self_report
    );
  }
  return LEGACY_JA_ACCESS_PRICES.premium_bundle;
}

// 日本版コースの元値・実売価格・固定額クーポンの対応表。完全版の通常購入は
// クーポンを使わず実売価格だけを表示する（JA_FULL_ACCESS_CHECKOUT_DISPLAY_VERSION）。
const JA_COURSE_CHECKOUT_PRICING = {
  self_report: {
    listAmount: SELF_REPORT_LIST_PRICE_JPY,
    saleAmount: SELF_REPORT_PRICE_JPY,
    couponId: `wt-release-self-report-off${SELF_REPORT_LIST_PRICE_JPY - SELF_REPORT_PRICE_JPY}-jpy`,
  },
  full_access: {
    listAmount: FULL_ACCESS_LIST_PRICE_JPY,
    saleAmount: FULL_ACCESS_PRICE_JPY,
    couponId: `wt-release-full-access-off${FULL_ACCESS_LIST_PRICE_JPY - FULL_ACCESS_PRICE_JPY}-jpy`,
  },
  premium_bundle: {
    listAmount: PREMIUM_BUNDLE_LIST_PRICE_JPY,
    saleAmount: PREMIUM_BUNDLE_PRICE_JPY,
    couponId: `wt-release-premium-off${PREMIUM_BUNDLE_LIST_PRICE_JPY - PREMIUM_BUNDLE_PRICE_JPY}-jpy`,
  },
} as const satisfies Record<
  AccessProduct,
  { listAmount: number; saleAmount: number; couponId: string }
>;
const JA_COURSE_COUPON_NAME = "リリース記念";
// 日本版完全版のStripe Checkoutは、2026-11-16の明示判断により二重価格（クーポン）を
// 表示せず、実売価格だけを「商品名 → 価格」の2段で見せる。請求額は変えない。
// 表示変更の前後を比較できるよう、Checkoutの表示バージョンとして記録する。
// 特典の変更に合わせ、決済画面の表示版を更新した（2026-12-04。10個目の特典で 2026-12-08 にも更新）。
const JA_FULL_ACCESS_CHECKOUT_DISPLAY_VERSION =
  "ja_full_access_checkout_plain_499_v5_20261208";
// 価格テスト（FULL_ACCESS_PRICE_TEST_VERSION）で¥699の群に入った人の決済画面。¥499の画面と同じ作りで、
// ¥699だけを直接表示・課金する。
const JA_FULL_ACCESS_TEST_CHECKOUT_DISPLAY_VERSION =
  "ja_full_access_checkout_plain_699_v5_20261208";
// 次の価格テスト（FULL_ACCESS_PRICE_TEST_980_VERSION）で¥980の群に入った人の決済画面。作りは同じで、¥980だけを直接表示・課金する。
const JA_FULL_ACCESS_TEST_980_CHECKOUT_DISPLAY_VERSION =
  "ja_full_access_checkout_plain_980_v4_20261208";
// 3つの額のテスト（FULL_ACCESS_PRICE_TEST_ABC_VERSION）で¥299の群に入った人の決済画面。作りは同じで、¥299だけを直接表示・課金する。
const JA_FULL_ACCESS_TEST_299_CHECKOUT_DISPLAY_VERSION =
  "ja_full_access_checkout_plain_299_v4_20261208";
// 韓国版完全版も、2026-11-17の明示判断により日本版と同じ表示にする。通常価格₩12,900と
// 「출시 기념」クーポンを出さず、実売価格₩4,900だけを表示・課金する。請求額は変えない。
const KO_FULL_ACCESS_CHECKOUT_DISPLAY_VERSION =
  "ko_full_access_checkout_plain_4900_v1_20261117";

// 値引きアンカー用クーポン (once・amount_off=discountAmount)。
// id に金額と通貨を埋めて、ロケール間の取り違えを防止する。
const CHECKOUT_COPY: Record<
  CheckoutLocale,
  {
    couponId: string;
    couponName: string;
    productName: string;
    productDescription: string;
    submitMessage: string;
  }
> = {
  ja: {
    couponId: "full-access-anchor-off791-jpy",
    couponName: "リリース記念",
    // 旧2コース画面からの購入用。表示時に約束した設計図込みの権利を維持する。
    productName: "ワタシのトリセツ 完全版パッケージ",
    productDescription:
      "自己診断・116万人の中のあなた・友達診断・友達の生の回答・専用PDF・相性診断に加え、運命の設計図、専属AI占い師「Alice」とのチャット30回、3種類のタロット占いをすべて解放。買い切りでお楽しみいただけます。",
    submitMessage:
      "一度きりの買い切りで、すべての診断結果・PDF・運命の設計図をずっと見返せます。30日間の返金保証つき。",
  },
  ko: {
    couponId: `full-access-anchor-off${FULL_ACCESS_LIST_PRICE_KRW - FULL_ACCESS_PRICE_KRW}-krw`,
    couponName: "출시 기념",
    productName: "앨리스 진단 완전판 패키지",
    productDescription:
      "자기 진단·친구 진단·전용 PDF·궁합 진단과 함께 운명의 설계도, 전담 점성술사 Alice와의 채팅 30회, 타로 세 종류를 모두 해제하는 완전판 패키지예요.",
    submitMessage:
      "한 번만 결제하면 계속 확인할 수 있어요. 30일 환불 보장. 결제 전 사이트의 이용약관 및 판매·환불 안내를 확인해 주세요.",
  },
  en: {
    couponId: `wt-release-full-access-off${EN_FULL_ACCESS_LIST_PRICE_USD_CENTS - EN_FULL_ACCESS_PRICE_USD_CENTS}-usd`,
    couponName: "Release offer",
    productName: "Alice Personalities — Complete Edition",
    productDescription:
      "Unlock your full personality report and PDF, friend insights, compatibility, Destiny Blueprint, 30 answers from your personal AI astrologer Alice, and all three tarot readings with one payment.",
    submitMessage:
      "One-time purchase. Includes all Complete Edition features. Tax included.",
  },
  id: {
    couponId: "wt-release-full-access-off80000-idr",
    couponName: "Penawaran peluncuran",
    productName: "Alice Personalities — Edisi Lengkap",
    productDescription:
      "Buka laporan kepribadian lengkap dan PDF, sudut pandang teman, kecocokan, Peta Takdir, 30 jawaban dari astrolog AI pribadi Alice, serta tiga jenis pembacaan tarot dengan satu kali pembayaran.",
    submitMessage:
      "Pembelian satu kali. Akses semua fitur Edisi Lengkap termasuk pajak. Garansi pengembalian dana 30 hari.",
  },
};

const CURRENT_FULL_ACCESS_COPY = {
  ja: {
    productName: "10個の特典すべて｜買い切り・30日返金保証",
    productDescription: null,
    submitMessage:
      "お支払い後、10個の特典がすべて利用可能になります。**自動更新・追加請求はありません。**",
  },
  ko: {
    // 日本語版と同じ構成。店舗名「앨리스 진단」がCheckout左上に出るため、商品名は安心材料に使い、
    // 説明文は出さない。販売・返金案内へのリンクは koreanCheckoutSubmitMessage が後ろに付ける。
    productName: "완전판｜1회 결제 · 30일 환불 보장",
    productDescription: null,
    submitMessage:
      "결제 후 모든 진단 결과가 열려요. **자동 갱신·추가 청구는 없어요.**",
  },
  en: {
    productName: "Alice Personalities — Complete Edition",
    productDescription:
      "Unlock your full personality report and PDF, friend insights, compatibility, Destiny Blueprint, 30 answers from your personal AI astrologer Alice, and all three tarot readings.",
    submitMessage:
      "One-time purchase. Includes all Complete Edition features. Tax included.",
  },
  id: {
    productName: "Alice Personalities — Edisi Lengkap",
    productDescription:
      "Buka laporan kepribadian lengkap dan PDF, sudut pandang teman, kecocokan, Peta Takdir, 30 jawaban dari astrolog AI pribadi Alice, serta tiga jenis pembacaan tarot.",
    submitMessage:
      "Pembelian satu kali. Akses semua fitur Edisi Lengkap termasuk pajak. Garansi pengembalian dana 30 hari.",
  },
} as const;

const SELF_REPORT_COPY = {
  ja: {
    productName: "ワタシのトリセツ 学生向けプラン",
    productDescription:
      "自己診断・友達診断・専用PDF・相性診断を、すべて買い切りで楽しめます。",
    submitMessage:
      "一度きりの買い切りで、自己診断・友達診断・相性診断と専用PDFをずっと見返せます。30日間の返金保証つき。",
  },
  ko: {
    productName: "앨리스 진단 학생 플랜",
    productDescription:
      "학생을 위한 플랜으로, 자기 진단의 잠긴 9개 섹션과 16페이지 이상의 전용 전자책, 친구 진단·타인 분석 PDF를 이용할 수 있어요. 궁합 진단·운명의 설계도·Alice·타로는 포함되지 않아요.",
    submitMessage:
      "한 번만 결제하면 자기 진단·친구 진단과 전용 PDF를 계속 확인할 수 있어요. 30일 환불 보장.",
  },
  en: {
    productName: "Unavailable English plan",
    productDescription: "This plan is not offered in English.",
    submitMessage: null,
  },
  id: {
    productName: "Paket ini tidak tersedia",
    productDescription: "Paket ini tidak ditawarkan dalam versi bahasa Indonesia.",
    submitMessage: null,
  },
} as const;

const PREMIUM_BUNDLE_COPY = {
  ja: {
    productName: "ワタシのトリセツ 全部入り・買い切り",
    productDescription:
      "自己診断・専用電子書籍・友達診断・他己分析PDF・相性診断・運命の設計図・専属占い師Aliceとのチャット30回を、すべて解放します。買い切り。",
    submitMessage:
      "一度きりの買い切りで、相性診断を含むすべての診断結果・運命の設計図・専属占い師とのチャットを利用できます。30日間の返金保証つき。",
  },
  ko: {
    productName: "앨리스 진단 프리미엄 코스",
    productDescription:
      "완전판의 모든 기능과 궁합 진단, 한국어 운명의 설계도에 더해, 나만의 전담 점성술사와 채팅 30회를 이용할 수 있어요. 1회 결제.",
    submitMessage:
      "한 번만 결제하면 궁합 진단을 포함한 모든 진단 결과, 운명의 설계도와 전담 점성술사 채팅을 이용할 수 있어요. 30일 환불 보장.",
  },
  en: {
    productName: "Unavailable English plan",
    productDescription: "This plan is not offered in English.",
    submitMessage: null,
  },
  id: {
    productName: "Paket ini tidak tersedia",
    productDescription: "Paket ini tidak ditawarkan dalam versi bahasa Indonesia.",
    submitMessage: null,
  },
} as const;

type CheckoutSessionCreateParams = NonNullable<
  Parameters<Stripe["checkout"]["sessions"]["create"]>[0]
>;
// Checkout 左の商品サムネ。日本語の現行学生プランは完全版と同じ見せ方に揃え、
// 完全版はAliceページ、プレミアムは運命の設計図ページと同じキービジュアルを使う。
// Stripe は JPEG/PNG/GIF 推奨なので webp ではなく PNG を使う。取得できる公開 https のみ許可。
function checkoutProductImage(
  locale: CheckoutLocale,
  product: AccessProduct,
): string | null {
  if (!BASE_URL.startsWith("https://")) return null;
  const path =
    product === "full_access" ||
    ((locale === "ja" || locale === "id") && product === "self_report")
      ? "/mascot/hoshiyomi-alice-writing-transparent.png"
      : product === "premium_bundle"
        ? "/mascot/unmei-hero.png"
        : "/checkout-fullaccess.png";
  return `${BASE_URL}${path}`;
}

// 日本語Webの結果アップグレード（¥899）の決済画面に出す、Aliceが「専用キャラ」と「鑑定書」を紹介する
// 届くものの見本の絵 (JA_WEB_RESULT_UPGRADE_CHECKOUT.imagePath、2026-12-03 に宝箱の絵から替えた)。
function checkoutResultUpgradeImage(): string | null {
  // ローカル開発だけ、DEV_CHECKOUT_RESULT_UPGRADE_IMAGE_URL で Stripe から読める画像URLを指定できる
  // （localhost の画像は Stripe が読めないため）。本番ビルド・Vercelでは無視する。
  const devImage =
    process.env.NODE_ENV !== "production" && process.env.VERCEL !== "1"
      ? process.env.DEV_CHECKOUT_RESULT_UPGRADE_IMAGE_URL?.trim() || null
      : null;
  if (devImage?.startsWith("https://")) return devImage;
  if (!BASE_URL.startsWith("https://")) return null;
  return `${BASE_URL}${JA_WEB_RESULT_UPGRADE_CHECKOUT.imagePath}`;
}

// getStripe() の非 null 戻り値 = Stripe クライアント型。
type StripeClient = NonNullable<ReturnType<typeof getStripe>>;

// 値引きアンカー用クーポンを取得 (無ければ作成)。金額・通貨が一致するものだけ採用。
// ★実課金安全: 解決できなければ null を返し、呼び出し側は Price ID (実額) にフォールバックする。
async function resolveAnchorCoupon(
  stripe: StripeClient,
  locale: CheckoutLocale,
): Promise<string | null> {
  const coupon = CHECKOUT_COPY[locale];
  const pricing = CHECKOUT_PRICING[locale];
  try {
    const c = await stripe.coupons.retrieve(coupon.couponId);
    if (
      !c.deleted &&
      c.valid &&
      c.amount_off === pricing.discountAmount &&
      c.currency === pricing.currency
    ) {
      return c.id;
    }
    // 既存だが金額/通貨が不一致 → 誤課金回避のため使わない。
    return null;
  } catch {
    // 未作成 → 作成 (id 固定で冪等)。
    try {
      const created = await stripe.coupons.create({
        id: coupon.couponId,
        amount_off: pricing.discountAmount,
        currency: pricing.currency,
        duration: "once",
        name: coupon.couponName,
      });
      return created.id;
    } catch {
      // 競合で他リクエストが作成済み → もう一度取得を試みる。
      try {
        const c = await stripe.coupons.retrieve(coupon.couponId);
        return !c.deleted &&
          c.valid &&
          c.amount_off === pricing.discountAmount &&
          c.currency === pricing.currency
          ? c.id
          : null;
      } catch {
        return null;
      }
    }
  }
}

// 日本版3コースの通常購入用クーポンを取得（無ければ作成）。
// 金額・通貨が一致しない既存クーポンは使わず、呼び出し側で実売価格へフォールバックする。
async function resolveJapaneseCourseCoupon(
  stripe: StripeClient,
  product: AccessProduct,
  override?: { listAmount: number; saleAmount: number; couponId: string; couponName: string },
): Promise<string | null> {
  const pricing = override ?? JA_COURSE_CHECKOUT_PRICING[product];
  const discountAmount = pricing.listAmount - pricing.saleAmount;
  const isExpectedCoupon = (
    coupon: Awaited<ReturnType<StripeClient["coupons"]["retrieve"]>>,
  ) =>
    !coupon.deleted &&
    coupon.valid &&
    coupon.amount_off === discountAmount &&
    coupon.currency === "jpy";

  try {
    const coupon = await stripe.coupons.retrieve(pricing.couponId);
    return isExpectedCoupon(coupon) ? coupon.id : null;
  } catch {
    try {
      const created = await stripe.coupons.create({
        id: pricing.couponId,
        amount_off: discountAmount,
        currency: "jpy",
        duration: "once",
        name: override?.couponName ?? JA_COURSE_COUPON_NAME,
      });
      return created.id;
    } catch {
      // 同時リクエストが先に作成した場合だけ、再取得で回収する。
      try {
        const coupon = await stripe.coupons.retrieve(pricing.couponId);
        return isExpectedCoupon(coupon) ? coupon.id : null;
      } catch {
        return null;
      }
    }
  }
}

// Price ID の実額がロケール別の saleAmount と一致するか検証 (ダッシュボードで価格変更された場合に
// 値引き経路 [LIST−DISCOUNT] で誤課金しないための安全弁)。
async function priceChargesSale(
  stripe: StripeClient,
  priceId: string,
  locale: CheckoutLocale,
): Promise<boolean> {
  const pricing = CHECKOUT_PRICING[locale];
  try {
    const price = await stripe.prices.retrieve(priceId);
    return (
      price.active &&
      price.type === "one_time" &&
      price.unit_amount === pricing.saleAmount &&
      price.currency === pricing.currency &&
      (process.env.STRIPE_AUTOMATIC_TAX_ENABLED !== "true" ||
        price.tax_behavior === "inclusive")
    );
  } catch {
    return false;
  }
}

// ===== レイテンシ削減: クーポン/価格検証の結果をプロセス内キャッシュ =====
// クリックのたびに Stripe へ往復すると遷移が遅く離脱に繋がる。値引き設定は不変/ほぼ不変
// なので warm な Function インスタンス内で使い回す (cold start でリセット=再取得されるので
// ダッシュボード変更も遠からず反映される)。
const cachedCouponIds: Partial<Record<CheckoutLocale, string>> = {};
const cachedJapaneseCourseCouponIds: Partial<Record<AccessProduct, string>> =
  {};
const cachedSaleChecks: Partial<
  Record<CheckoutLocale, { value: boolean; at: number; priceId: string }>
> = {};
const SALE_OK_TTL_MS = 10 * 60 * 1000; // 価格実額検証は 10 分 TTL

async function getCouponIdCached(
  stripe: StripeClient,
  locale: CheckoutLocale,
): Promise<string | null> {
  if (cachedCouponIds[locale]) return cachedCouponIds[locale] ?? null;
  const id = await resolveAnchorCoupon(stripe, locale);
  if (id) cachedCouponIds[locale] = id; // 失敗(null)はキャッシュせず次回再試行
  return id;
}

async function getJapaneseCourseCouponIdCached(
  stripe: StripeClient,
  product: AccessProduct,
): Promise<string | null> {
  if (cachedJapaneseCourseCouponIds[product]) {
    return cachedJapaneseCourseCouponIds[product] ?? null;
  }
  const id = await resolveJapaneseCourseCoupon(stripe, product);
  if (id) cachedJapaneseCourseCouponIds[product] = id;
  return id;
}

async function getSaleOkCached(
  stripe: StripeClient,
  priceId: string,
  locale: CheckoutLocale,
): Promise<boolean> {
  const now = Date.now();
  const cached = cachedSaleChecks[locale];
  if (
    cached &&
    cached.priceId === priceId &&
    now - cached.at < SALE_OK_TTL_MS
  ) {
    return cached.value;
  }
  const value = await priceChargesSale(stripe, priceId, locale);
  cachedSaleChecks[locale] = { value, at: now, priceId };
  return value;
}

export async function POST(request: NextRequest) {
  // 受付→Session作成の処理時間計測の起点。checkout_session_created の
  // metadata (server_duration_ms) に記録する。応答やUXには影響させない。
  const requestReceivedAt = Date.now();
  const originCheck = checkOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.error }, { status: 403 });
  }

  // 接続元ごとの回数制限は受付の直後に数え始め、結果は下の「本人の解決」とまとめて待つ。
  // DBとの往復を1回ずつ順番に待つと、そのぶんボタンを押してから決済画面までが遅くなるため。
  // 制限を超えていたら、本人の権利確認やStripeの呼び出しより前に429で止める（従来と同じ）。
  const ipLimitPromise = consumeRateLimit(request, {
    scope: "full-access-checkout-ip",
    limit: 10,
    windowSeconds: 600,
  });
  // 下の入力チェックで先に返る場合に、待たれないまま失敗しても未処理のエラーにしない。
  ipLimitPromise.catch(() => undefined);

  // ===== Stripe 環境 =====
  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.json(
      { error: "STRIPE_SECRET_KEY not configured" },
      { status: 500 },
    );
  }
  // ===== 対象本人の解決 (owner_token 優先 → session fallback) =====
  // owner_token は推測不可 (nanoid 22) の秘密トークン。閲覧と同じ capability なので、
  // これで本人を解決してよい。Cookie が無いスマホでも課金できるのが目的。
  const parsedBody = await readJsonObject(request, 2 * 1024);
  if (!parsedBody.ok) {
    return NextResponse.json(
      { error: parsedBody.error },
      { status: parsedBody.status },
    );
  }
  const body = parsedBody.value;
  const checkoutAttemptId =
    body.checkout_attempt_id === undefined
      ? randomUUID()
      : normalizeCheckoutAttemptId(body.checkout_attempt_id);
  if (!checkoutAttemptId) {
    return NextResponse.json(
      { error: "Invalid checkout attempt" },
      { status: 400 },
    );
  }
  if (body.supports_sheet !== undefined && typeof body.supports_sheet !== "boolean") {
    return NextResponse.json({ error: "Invalid supports_sheet" }, { status: 400 });
  }
  if (body.sheet_fallback !== undefined && typeof body.sheet_fallback !== "boolean") {
    return NextResponse.json({ error: "Invalid sheet_fallback" }, { status: 400 });
  }
  if (body.ui_mode !== undefined && body.ui_mode !== "embedded") {
    return NextResponse.json({ error: "Invalid ui mode" }, { status: 400 });
  }
  if (
    body.payment_method !== undefined &&
    body.payment_method !== "paypay"
  ) {
    return NextResponse.json(
      { error: "Invalid payment method" },
      { status: 400 },
    );
  }
  // ui_mode:'embedded' は既存クライアントとの互換用。指定がなければカード・Link・
  // PayPayなどをStripe-hosted Checkoutで扱う。
  const paypayRedirect = body.payment_method === "paypay";
  const embedded = body.ui_mode === "embedded" && !paypayRedirect;
  const checkoutLocale: CheckoutLocale =
    body.locale === "ko"
      ? "ko"
      : body.locale === "en"
        ? "en"
        : body.locale === "id"
          ? "id"
          : "ja";
  if (body.product !== undefined && !isAccessProduct(body.product)) {
    return NextResponse.json({ error: "Invalid product" }, { status: 400 });
  }
  // product 未指定は既存クライアント互換のため full_access。
  // 不正値は完全版へフォールバックせず、誤課金防止で拒否する。
  const requestedProduct: AccessProduct = body.product ?? "full_access";
  const product: AccessProduct = requestedProduct;
  const priceMarket = product === "full_access"
    ? fullAccessMarketForRequest(request)
    : checkoutLocale;
  const japaneseUpgradeCheckout = checkoutLocale === "ja" && product === "premium_bundle";
  if (japaneseUpgradeCheckout && body.paywall_source !== "result_upgrade_after_answers") {
    return NextResponse.json({ error: "result_upgrade_answers_required" }, { status: 403 });
  }
  const lineUpgradeCheckout = japaneseUpgradeCheckout && body.sales_channel === "line";
  const lineBuyer = lineUpgradeCheckout && body.sales_channel === "line" ? await getLineResultUpgradeSession() : null;
  if (lineUpgradeCheckout && (!lineBuyer || body.paywall_source !== "result_upgrade_after_answers")) {
    return NextResponse.json({ error: "line_channel_required", code: "line_channel_required" }, { status: 403 });
  }
  if (lineUpgradeCheckout && !lineBuyer?.lineUserId) {
    return NextResponse.json({ error: "line_recipient_required" }, { status: 403 });
  }
  if ((checkoutLocale === "en" || checkoutLocale === "id") && product !== "full_access") {
    return NextResponse.json(
      { error: "product_not_offered", code: "product_not_offered" },
      { status: 400 },
    );
  }
  const allowAds = checkoutLocale !== "en" || measurementChoice(request.headers.get("cookie") ?? "") === "granted";
  const ttclid = allowAds ? normalizeAttributionId(body.ttclid) : undefined;
  const ttp = allowAds ? normalizeAttributionId(body.ttp) : undefined;
  if ([ttclid, ttp].some((value) => value === null)) {
    return NextResponse.json(
      { error: "Invalid advertising attribution" },
      { status: 400 },
    );
  }
  // 現行オファー以外を販売しない。公開前のHTML/JSを開いたままのタブや
  // CDN・アプリ内ブラウザの旧画面から、廃止済み価格のCheckoutが作られるのを防ぐ。
  // 409 は既存クライアントも再読込として扱うため、安全に現行カードへ復帰できる。
  const currentPaywallVersion = accessPaywallVersionForLocale(checkoutLocale);
  if (body.paywall_version !== currentPaywallVersion) {
    return NextResponse.json(
      {
        error: "stale_paywall",
        code: "stale_paywall",
        refresh_required: true,
        current_paywall_version: currentPaywallVersion,
      },
      { status: 409 },
    );
  }
  // 日本版・韓国版は完全版へ一本化。旧購入の権利・返金互換は別経路で維持する。
  // premium_bundle は日本版の旧購入からのアップグレード互換用としてのみ許可する。
  if ((checkoutLocale === "ja" || checkoutLocale === "id") && !isCurrentJapaneseAccessProduct(product)) {
    return NextResponse.json(
      {
        error: "product_not_offered",
        code: "product_not_offered",
      },
      { status: 400 },
    );
  }
  if (checkoutLocale === "ko" && !isCurrentKoreanAccessProduct(product) &&
    !(product === "premium_bundle" && body.paywall_source === "result_upgrade_after_answers")) {
    return NextResponse.json(
      {
        error: "product_not_offered",
        code: "product_not_offered",
      },
      { status: 400 },
    );
  }
  const paywallVersion =
    body.paywall_version === undefined
      ? "legacy"
      : isThreeCoursePaywallVersion(body.paywall_version)
        ? body.paywall_version
        : null;
  if (paywallVersion === null) {
    return NextResponse.json(
      { error: "Invalid paywall version" },
      { status: 400 },
    );
  }
  const usesCurrentOffer = paywallVersion === currentPaywallVersion;
  const paywallPlacement =
    body.paywall_placement === undefined
      ? "unknown"
      : body.paywall_placement === "inline" ||
          body.paywall_placement === "modal"
        ? body.paywall_placement
        : null;
  if (paywallPlacement === null) {
    return NextResponse.json(
      { error: "Invalid paywall placement" },
      { status: 400 },
    );
  }
  // 戻り先は allowlist 化 (任意 URL への open redirect を防ぐ)。既定 me。
  // すべてのコースで呼び出し元へ戻す。友達・相性ページ側では、対象機能を
  // 解放できる商品だけに表示を絞る。
  const requestedReturnTo =
    body.return_to === "tako"
      ? "tako"
      : body.return_to === "aisho"
        ? "aisho"
        : body.return_to === "hoshiyomi"
          ? "hoshiyomi"
          : body.return_to === "unmei"
            ? "unmei"
            : body.return_to === "tarot"
              ? "tarot"
              : "me";
  const returnTo = requestedReturnTo;
  const checkoutCopy =
    product === "self_report"
      ? (checkoutLocale === "ja" || checkoutLocale === "id") && usesCurrentOffer
        ? {
            ...CURRENT_FULL_ACCESS_COPY.ja,
            productName: SELF_REPORT_COPY.ja.productName,
            productDescription: SELF_REPORT_COPY.ja.productDescription,
            // 完全版向けの支払い直前コピーは引き継がない（従来どおり非表示）。
            submitMessage: null,
          }
        : SELF_REPORT_COPY[checkoutLocale]
        : product === "premium_bundle"
          ? PREMIUM_BUNDLE_COPY[checkoutLocale]
          : usesCurrentOffer
            ? CURRENT_FULL_ACCESS_COPY[checkoutLocale]
            : CHECKOUT_COPY[checkoutLocale];
  const baseCheckoutPricing = CHECKOUT_PRICING[priceMarket];
  const priceId =
    product === "full_access" && priceMarket === "ko"
      ? getFullAccessPriceId("ko")
      : null;
  const normalizedPaywallSource = normalizePaywallSource(body.paywall_source);
  const paywallSource =
    returnTo === "tako" && normalizedPaywallSource === DIRECT_PAYWALL_SOURCE
      ? "tako_promo_card"
      : normalizedPaywallSource;
  const bodyToken =
    body.owner_token === undefined || body.owner_token === null
      ? ""
      : isSafeOpaqueToken(body.owner_token)
        ? body.owner_token
        : null;
  if (bodyToken === null) {
    return NextResponse.json({ error: "Invalid owner token" }, { status: 400 });
  }

  // 回数制限2つ（接続元・本人）と本人の解決は互いに依存しないので、同時に待つ。
  const [ipLimit, ownerLimit, resolvedBuyer] = await Promise.all([
    ipLimitPromise,
    bodyToken
      ? consumeRateLimit(request, {
          scope: "full-access-checkout-owner",
          identifier: bodyToken,
          limit: 6,
          windowSeconds: 600,
        })
      : null,
    lineBuyer ? null : resolveFullAccessBuyer(request, bodyToken),
  ]);
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: "Too many checkout attempts" },
      {
        status: 429,
        headers: { "Retry-After": String(ipLimit.retryAfterSeconds ?? 60) },
      },
    );
  }
  if (ownerLimit && !ownerLimit.allowed) {
    return NextResponse.json(
      { error: "Too many checkout attempts" },
      {
        status: 429,
        headers: {
          "Retry-After": String(ownerLimit.retryAfterSeconds ?? 60),
        },
      },
    );
  }

  if (lineBuyer && bodyToken && bodyToken !== lineBuyer.owner_token) {
    return NextResponse.json({ error: "result owner mismatch" }, { status: 403 });
  }
  const buyer = lineBuyer ?? resolvedBuyer;
  // ★ゲスト決済: buyer が解決できなくても 401 にしない。誰でも購入できるようにし、
  //   本人紐付けは webhook が Stripe 確定 email を優先キーに行う (email or id で紐付け)。
  //   userId=null がゲスト。買い手が判る場合のみ user_id/owner_token を使う。
  const userId: string | null = buyer?.id ?? null;

  // ===== 二重課金防止 + 差額計算 =====
  // 本人が判る場合だけ現在の権限を並列取得する。クライアント表示は信用せず、
  // Checkout直前のこの値だけで実売価格を決める。
  // 同じリクエストの中で使う確認（現在の権利・購入履歴・価格テストの群）は互いに依存しないので、
  // ここで同時に始めてまとめて待つ。判定に使う値と、下で返すエラーの順番は従来と同じ。
  //   - 完全版の権利は hasSelfReportAccess の中でも引くので、同じ結果を共有する。
  //   - プレミアムの権利は購入履歴から決まる（hasPremiumBundleAccess と同じ判定）ので、
  //     差額計算に使う購入履歴を1回だけ引いて両方に使う。
  const fullAccessCheck = userId ? hasFullAccess(userId) : null;
  const usesJaPriceAssignment = product === "full_access" && priceMarket === "ja";
  const [selfReportAccess, fullAccess, purchaseEntitlements, jaPriceAssignmentResult] =
    await Promise.all([
      userId && fullAccessCheck
        ? hasSelfReportAccess(userId, { full: fullAccessCheck })
        : false,
      fullAccessCheck ?? false,
      userId ? getAccessPurchaseEntitlements(userId) : EMPTY_ACCESS_ENTITLEMENTS,
      // 失敗は、従来と同じ位置（購入済み・アップグレード条件の確認のあと）で503にする。
      usesJaPriceAssignment
        ? resolveJaFullAccessPriceAssignment(buyer).then(
            (assignment) => ({ ok: true as const, assignment }),
            () => ({ ok: false as const }),
          )
        : null,
    ]);
  const entitlements: AccessEntitlements = userId
    ? {
        selfReport: selfReportAccess,
        full: fullAccess,
        premiumBundle: purchaseEntitlements.premiumBundle,
      }
    : EMPTY_ACCESS_ENTITLEMENTS;
  const alreadyPurchased =
    product === "self_report"
      ? entitlements.selfReport
      : product === "full_access"
        ? entitlements.full
        : entitlements.premiumBundle;
  if (alreadyPurchased) {
    const code =
      product === "self_report"
        ? "already_self_report"
        : product === "full_access"
          ? "already_full"
          : "already_premium_bundle";
    return NextResponse.json(
      {
        error: code,
        code,
      },
      { status: 409 },
    );
  }
  const isResultUpgradeCheckout =
    (checkoutLocale === "ja" || checkoutLocale === "ko") &&
    product === "premium_bundle" &&
    paywallSource === "result_upgrade_after_answers";
  if (
    isResultUpgradeCheckout &&
    !entitlements.full &&
    (checkoutLocale !== "ja" || !entitlements.selfReport)
  ) {
    return NextResponse.json(
      {
        error: "result_upgrade_ineligible",
        code: "result_upgrade_ineligible",
      },
      { status: 409 },
    );
  }
  // Saved answers are private: require the logged-in owner and five answers in the purchase language.
  if (isResultUpgradeCheckout) {
    const session = lineUpgradeCheckout ? lineBuyer : await getSession(request);
    if (!session || session.id !== userId || (bodyToken && bodyToken !== session.owner_token)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }
    const { data: upgrade, error } = await supabaseAdmin
      .from("result_upgrades")
      .select("locale, answers")
      .eq("user_id", session.id)
      .maybeSingle();
    if (error) {
      return NextResponse.json({ error: "result upgrade database is not ready" }, { status: 503 });
    }
    if (upgrade?.locale !== checkoutLocale || !normalizeResultUpgradeAnswers(upgrade?.answers)) {
      return NextResponse.json({ error: "result_upgrade_answers_required", code: "result_upgrade_answers_required" }, { status: 409 });
    }
  }
  const resultUpgradePrice = checkoutLocale === "ko"
    ? KO_RESULT_UPGRADE_PRICE_KRW
    : RESULT_UPGRADE_PRICE_JPY;
  const resultUpgradeOfferVersion = lineUpgradeCheckout
    ? LINE_RESULT_UPGRADE_OFFER_VERSION
    : checkoutLocale === "ko"
    ? KO_RESULT_UPGRADE_OFFER_VERSION
    : RESULT_UPGRADE_OFFER_VERSION;
  // 日本円の完全版は、価格テストの群（人ごとに固定）で請求額が決まる。見積もりAPIと同じ判定を使い、
  // 画面に出した額と一致しなければ下の stale_paywall で決済を作らない。
  let jaPriceAssignment: JaFullAccessPriceAssignment = { arm: "control", enrolled: false };
  if (jaPriceAssignmentResult) {
    if (!jaPriceAssignmentResult.ok) {
      return NextResponse.json({ error: "price_temporarily_unavailable" }, { status: 503 });
    }
    jaPriceAssignment = jaPriceAssignmentResult.assignment;
  }
  const jaPriceOffer = jaFullAccessOfferForArm(jaPriceAssignment.arm);
  const checkoutPricing = product === "full_access" && priceMarket === "ja"
    ? {
        ...baseCheckoutPricing,
        saleAmount: jaPriceOffer.saleAmount,
        listAmount: jaPriceOffer.listAmount,
        discountAmount: jaPriceOffer.couponAmount,
      }
    : baseCheckoutPricing;
  const regionalQuote = product === "full_access"
    ? fullAccessQuoteForMarket(priceMarket, checkoutLocale === "ko" && entitlements.selfReport, jaPriceAssignment.arm)
    : null;
  if (regionalQuote && (
    body.displayed_price_market !== regionalQuote.market ||
    body.displayed_price_minor !== regionalQuote.amountMinor
  )) {
    // 旧画面や通信経路が変わった場合は、価格を更新するまでセッションを作らない。
    return NextResponse.json(
      { error: "stale_paywall", code: "stale_paywall", refresh_required: true },
      { status: 409 },
    );
  }
  if (paypayRedirect && priceMarket !== "ja") {
    return NextResponse.json(
      { error: "payment_method_not_offered", code: "payment_method_not_offered" },
      { status: 400 },
    );
  }
  const effectivePrice = regionalQuote?.amountMinor ?? (isResultUpgradeCheckout
    ? resultUpgradePrice
    : accessProductPriceForCheckout(checkoutLocale, product, entitlements, paywallVersion));
  const coursePrice = regionalQuote ? checkoutPricing.saleAmount
    : isResultUpgradeCheckout ? resultUpgradePrice
    : accessProductPriceForCheckout(checkoutLocale, product, EMPTY_ACCESS_ENTITLEMENTS, paywallVersion);
  const regionalOfferMetadata: Record<string, string> = regionalQuote
    ? {
        price_market: priceMarket,
        regional_offer_version: FULL_ACCESS_REGION_OFFER_VERSION,
        // 価格テストの対象者だけ、どちらの群かを残す（対象外の人は従来どおり何も付けない）。
        ...(jaPriceAssignment.test
          ? { price_test_version: jaPriceAssignment.test.version, price_test_arm: jaPriceAssignment.test.arm }
          : {}),
      }
    : {};
  // 差額依存関係は users.plan ではなく、実際に残っている有効な購入履歴で記録する。
  // 旧来の plan='full' ユーザーには価格上の優待を維持しつつ、存在しない決済へ
  // premium_bundle を依存させない。（購入履歴は上の権利確認と同時に取得済み）
  const upgradeFrom = purchaseEntitlements.full
    ? "full_access"
    : purchaseEntitlements.selfReport
      ? "self_report"
      : "none";
  const inlineFullUpgrade =
    product === "full_access" &&
    effectivePrice !== checkoutPricing.saleAmount;
  // 日本版の新価格テストは inline price_data でサーバ固定する。
  // 韓国版の通常購入だけは従来の通貨別 Price ID を継続する。
  if (
    product === "full_access" &&
    priceMarket === "ko" &&
    !inlineFullUpgrade &&
    !priceId
  ) {
    const envName = "STRIPE_PRICE_FULL_ACCESS_KRW";
    return NextResponse.json(
      { error: `${envName} not configured` },
      { status: 500 },
    );
  }

  // 購入後の着地:
  //   ログイン中/owner_token あり → 既定は自分のトリセツ (/me/[owner_token])。
  //     body.return_to==='tako' のとき (/tako から購入) は /tako/[owner_token] に戻す
  //     (2026-07-22 完全版一本化: 友達診断ロックからの購入者は元の /tako に戻す)。
  //   ゲスト → 「購入完了 → 登録メールでログイン」ページ。
  const ownerToken = (buyer?.owner_token ?? "").trim();
  const localePrefix =
    checkoutLocale === "ko"
      ? "/ko"
      : checkoutLocale === "en"
        ? "/en"
        : checkoutLocale === "id"
          ? "/id"
          : "";
  const checkoutBaseUrl = getCheckoutBaseUrl(request);
  const aishoPath = `${localePrefix}/aisho`;
  // /aisho からの購入 (return_to='aisho') は、閲覧中のペア (?a=&b=) ごと /aisho に戻す。
  // クエリ値は実在の32タイプIDのみ許可 (success/cancel URL への注入を防ぐ)。
  const aishoPairQuery = (() => {
    if (returnTo !== "aisho") return null;
    const a = body.aisho_a;
    const b = body.aisho_b;
    const valid = new Set<string>(allThirtyTwoTypeIds() as string[]);
    return typeof a === "string" &&
      typeof b === "string" &&
      valid.has(a) &&
      valid.has(b) &&
      a !== b
      ? `a=${a}&b=${b}`
      : null;
  })();
  const successPath =
    lineUpgradeCheckout ? "/line/result-upgrade?paid=1&session_id={CHECKOUT_SESSION_ID}" : returnTo === "aisho"
      ? `${aishoPath}?${aishoPairQuery ? `${aishoPairQuery}&` : ""}paid=1&session_id={CHECKOUT_SESSION_ID}`
      : returnTo === "hoshiyomi"
        ? `${localePrefix}/hoshiyomi?paid=1&session_id={CHECKOUT_SESSION_ID}`
        : returnTo === "unmei"
          ? `${localePrefix}/unmei?checkout=success&session_id={CHECKOUT_SESSION_ID}`
          : returnTo === "tarot"
            ? `${localePrefix}/tarot?paid=1&session_id={CHECKOUT_SESSION_ID}`
          : returnTo === "tako"
            ? `${localePrefix}/tako/${ownerToken}?paid=1&session_id={CHECKOUT_SESSION_ID}`
            : `${localePrefix}/me/${ownerToken}?paid=1&session_id={CHECKOUT_SESSION_ID}`;
  // 日本語の完全版は、どのページから買っても自己診断結果ページ (/me) に戻す (2026-11-26 本人指示)。
  // 準備画面 → 解放の発表 → 自己診断結果への着地、をひと続きで見せるため (PurchaseLoadingScreen)。
  // キャンセルしたときは、今までどおり購入前にいたページへ戻す (下の cancelPath)。
  const purchaseLandingPath =
    checkoutLocale === "ja" &&
    product === "full_access" &&
    !lineUpgradeCheckout &&
    returnTo !== "me"
      ? `/me/${ownerToken}?paid=1&session_id={CHECKOUT_SESSION_ID}`
      : null;
  const successUrl = ownerToken
    ? `${checkoutBaseUrl}${purchaseLandingPath ?? successPath}`
    : `${checkoutBaseUrl}${localePrefix}/purchase-complete?session_id={CHECKOUT_SESSION_ID}`;
  // キャンセルは購入前にいたページへ戻す。/aisho はゲスト (owner_token なし) でも
  // /aisho に戻す (従来はトップに落ちて迷子になっていた)。
  const cancelBasePath =
    lineUpgradeCheckout ? "/line/result-upgrade" : isResultUpgradeCheckout && checkoutLocale === "ja" ? `${localePrefix}/me/${ownerToken}` : returnTo === "aisho"
      ? `${aishoPath}${aishoPairQuery ? `?${aishoPairQuery}` : ""}`
      : returnTo === "hoshiyomi"
        ? `${localePrefix}/hoshiyomi`
        : returnTo === "unmei"
          ? `${localePrefix}/unmei`
          : returnTo === "tarot"
            ? `${localePrefix}/tarot`
          : ownerToken
            ? `${localePrefix}/${returnTo}/${ownerToken}`
            : localePrefix || "/";
  const cancelParams = new URLSearchParams({
    checkout: "cancelled",
    product,
    checkout_attempt_id: checkoutAttemptId,
  });
  const cancelSignature = allowAds ? signCheckoutCancellation(checkoutAttemptId) : null;
  if (cancelSignature) {
    cancelParams.set("checkout_cancel_signature", cancelSignature);
  }
  const cancelAnchor =
    returnTo === "me" || returnTo === "tako" || returnTo === "aisho"
      ? "#fullaccess-promo"
      : returnTo === "unmei"
        ? "#unmei-purchase"
        : returnTo === "tarot"
          ? "#fullaccess-promo"
        : "";
  const cancelPath = `${cancelBasePath}${cancelBasePath.includes("?") ? "&" : "?"}${cancelParams.toString()}${cancelAnchor}`;
  const cancelUrl = `${checkoutBaseUrl}${cancelPath}`;

  // ログイン中は email を prefill。ゲストは Stripe が Checkout で email を収集する。
  const customerEmail =
    typeof buyer?.email === "string" && buyer.email.includes("@")
      ? buyer.email
      : undefined;

  // ===== 「買いたくなる」表示: 商品説明/画像 + ロケール別の値引き表示 =====
  // 安全設計:
  //   - 日本版完全版はクーポンを使わず、実売価格の price_data を直接表示する。
  //     それ以外の日本版コースはサーバ定数の元値 + 固定額クーポンを使い、
  //     解決失敗時は実売価格の price_data へフォールバックする。
  //   - 英語版完全版も同じ構造で $12.90 − $7.91 = $4.99 を表示し、
  //     クーポン解決失敗時は $4.99 の直接課金へフォールバックする。
  //   - 韓国版完全版は Price ID の実額検証とクーポン解決の両方が成功した場合だけ
  //     二重価格を表示する。
  // どの経路でもクーポン失敗によって元値を誤請求しない。
  const isStandardJapaneseCoursePurchase =
    !isResultUpgradeCheckout &&
    priceMarket === "ja" &&
    usesCurrentOffer &&
    upgradeFrom === "none" &&
    effectivePrice === coursePrice;
  // 完全版はクーポンを使わず、下の inline price_data で実売価格を直接表示・課金する。
  const usesPlainJapaneseFullAccessCheckout =
    isStandardJapaneseCoursePurchase && product === "full_access";
  // 鍵から来た人の決済画面の文言の出し分け（2026-12-02〜、lib/checkout-key-copy-test.ts）。
  // 日本語版の完全版の通常購入で、結果ページへ戻る決済画面のうち、入口が鍵つきの本文のものだけが対象。
  // key の群は商品名と支払いボタンの上の一言を押した鍵の中身に合わせる。価格・請求額は変えない。
  const keyCopyAssignment = checkoutKeyCopyAssignment({
    eligible:
      usesPlainJapaneseFullAccessCheckout &&
      checkoutLocale === "ja" &&
      returnTo === "me" &&
      !lineUpgradeCheckout,
    paywallSource,
    userId,
  });
  // 日本語版完全版の通常購入では、戻り先を問わず決済画面の商品画像を出し分ける。
  const imageAssignment = checkoutImageAssignment({
    eligible: usesPlainJapaneseFullAccessCheckout && checkoutLocale === "ja" && !lineUpgradeCheckout,
    userId,
  });
  const productImage =
    japaneseUpgradeCheckout && !lineUpgradeCheckout
      ? checkoutResultUpgradeImage()
      : imageAssignment?.imagePath
        ? (BASE_URL.startsWith("https://") ? `${BASE_URL}${imageAssignment.imagePath}` : null)
        : checkoutProductImage(checkoutLocale, product);
  const productDescription = lineUpgradeCheckout
    ? `5つの自由回答から専用キャラクター・タイプ名・自己診断結果・5章の鑑定書を作成。税込${RESULT_UPGRADE_PRICE_JPY}円の買い切り。`
    : isResultUpgradeCheckout && checkoutLocale === "ja"
    ? JA_WEB_RESULT_UPGRADE_CHECKOUT.productDescription
    : isResultUpgradeCheckout && checkoutLocale === "ko"
    ? "5개 답변으로 만드는 나만의 캐릭터, 유형 이름, 자기 분석 결과와 전용 보고서 · 1회 결제"
    : checkoutCopy.productDescription;
  const productData: {
    name: string;
    description?: string;
    images?: string[];
    tax_code?: string;
  } = {
    name:
      lineUpgradeCheckout ? "結果アップグレード（LINE）" : isResultUpgradeCheckout && checkoutLocale === "ja" ? JA_WEB_RESULT_UPGRADE_CHECKOUT.productName : isResultUpgradeCheckout && checkoutLocale === "ko"
        ? "결과 업그레이드"
        : upgradeFrom !== "none"
        ? checkoutLocale === "ko"
          ? "완전판 업그레이드"
          : checkoutLocale === "en"
            ? `${checkoutCopy.productName} upgrade`
            : checkoutLocale === "id"
              ? `Upgrade ke ${checkoutCopy.productName}`
            : checkoutCopy === CURRENT_FULL_ACCESS_COPY.ja
              // 現行の商品名は安心材料まで含むので、差額での購入には短い名前を使う。
              ? "完全版へのアップグレード"
              : `${checkoutCopy.productName}へのアップグレード`
        : keyCopyAssignment?.copy
          ? keyCopyAssignment.copy.productName
          : checkoutCopy.productName,
    ...(productDescription ? { description: productDescription } : {}),
    ...(productImage ? { images: [productImage] } : {}),
    ...(process.env.STRIPE_TAX_CODE_DIGITAL_SERVICES
      ? { tax_code: process.env.STRIPE_TAX_CODE_DIGITAL_SERVICES }
      : {}),
  };

  const productSubmitMessage = lineUpgradeCheckout
    ? `通常価格${LINE_RESULT_UPGRADE_LIST_PRICE_JPY.toLocaleString("ja-JP")}円から${LINE_RESULT_UPGRADE_COUPON_JPY}円クーポン適用で税込${RESULT_UPGRADE_PRICE_JPY}円の買い切りです。Alice Plusの定期課金とは別購入で、LINEメニューから結果を受け取れます。30日間の返金保証。`
    : isResultUpgradeCheckout && checkoutLocale === "ja"
    ? JA_WEB_RESULT_UPGRADE_CHECKOUT.submitMessage
    : isResultUpgradeCheckout && checkoutLocale === "ko"
    ? "5개 답변으로 나만의 캐릭터와 전용 보고서를 만들어요. 1회 결제 · 추가 요금 없음 · 30일 환불 보장."
    : keyCopyAssignment?.copy
    ? keyCopyAssignment.copy.submitMessage
    : checkoutCopy.submitMessage;
  const submitMessage = checkoutLocale === "ko"
    ? koreanCheckoutSubmitMessage(productSubmitMessage, BASE_URL)
    : productSubmitMessage;

  let lineItems: NonNullable<CheckoutSessionCreateParams["line_items"]>;
  let discounts: CheckoutSessionCreateParams["discounts"];
  let chargedAmount: number;

  // 韓国市場の完全版の通常購入も同じく、実売価格だけを直接表示・課金する。
  const usesPlainKoreanFullAccessCheckout =
    !isResultUpgradeCheckout &&
    priceMarket === "ko" &&
    product === "full_access" &&
    usesCurrentOffer &&
    upgradeFrom === "none" &&
    effectivePrice === coursePrice;
  // 日本語Webの結果アップグレードの値札の画面の A/B の群（画面と同じく owner_token から計算）。
  const resultUpgradeScreen = japaneseUpgradeCheckout && !lineUpgradeCheckout
    ? await resultUpgradeScreenFor(ownerToken)
    : null;
  const checkoutDisplayMetadata: Record<string, string> =
    usesPlainJapaneseFullAccessCheckout
      ? {
          checkout_display_version: jaPriceAssignment.arm === "test299"
            ? JA_FULL_ACCESS_TEST_299_CHECKOUT_DISPLAY_VERSION
            : jaPriceAssignment.arm === "test980"
            ? JA_FULL_ACCESS_TEST_980_CHECKOUT_DISPLAY_VERSION
            : jaPriceAssignment.arm === "test" || jaPriceAssignment.arm === "test1000"
            ? JA_FULL_ACCESS_TEST_CHECKOUT_DISPLAY_VERSION
            : JA_FULL_ACCESS_CHECKOUT_DISPLAY_VERSION,
          // 鍵から来た人の出し分けの対象だけ、版と群を付ける（key の群は表示バージョンも上書きする）。
          ...(keyCopyAssignment?.metadata ?? {}),
          ...(imageAssignment?.metadata ?? {}),
        }
      : usesPlainKoreanFullAccessCheckout
        ? { checkout_display_version: KO_FULL_ACCESS_CHECKOUT_DISPLAY_VERSION }
        : japaneseUpgradeCheckout && !lineUpgradeCheckout
          ? {
              checkout_display_version: JA_WEB_RESULT_UPGRADE_CHECKOUT.displayVersion,
              result_upgrade_screen_test: RESULT_UPGRADE_SCREEN_TEST_VERSION,
              result_upgrade_screen: resultUpgradeScreen ?? "current",
              // refined 群の値札（¥2,198 − ¥1,299 クーポン）の版。Stripeの決済画面の表示（上）とは別に記録する。
              // current 群は記録なし（従来の ¥1,398 − ¥499 の値札）。
              ...(resultUpgradeScreen === "refined"
                ? { price_display_version: WEB_RESULT_UPGRADE_PRICE_DISPLAY_VERSION }
                : {}),
            }
          : {};
  const japaneseCourseCouponId =
    isStandardJapaneseCoursePurchase &&
    !usesPlainJapaneseFullAccessCheckout &&
    JA_COURSE_CHECKOUT_PRICING[product].listAmount >
      JA_COURSE_CHECKOUT_PRICING[product].saleAmount
      ? await getJapaneseCourseCouponIdCached(stripe, product)
      : null;
  const isStandardLocalizedFullAccessPurchase =
    (priceMarket === "en" || priceMarket === "id") &&
    product === "full_access" &&
    usesCurrentOffer &&
    upgradeFrom === "none" &&
    effectivePrice === coursePrice;
  const localizedFullAccessCouponId =
    isStandardLocalizedFullAccessPurchase &&
    checkoutPricing.listAmount > checkoutPricing.saleAmount
      ? await getCouponIdCached(stripe, priceMarket)
      : null;

  // LINE経由の決済画面だけ、¥1,398 − LINE結果アップグレードクーポン で見せる。
  // Webは 2026-12-03 からクーポンの行を出さず、¥899を直接表示・課金する (下の premium_bundle の分岐)。
  const lineUpgradeCouponId = japaneseUpgradeCheckout && lineUpgradeCheckout
    ? await resolveJapaneseCourseCoupon(stripe, product, {
        listAmount: LINE_RESULT_UPGRADE_LIST_PRICE_JPY,
        saleAmount: RESULT_UPGRADE_PRICE_JPY,
        couponId: `wt-line-result-upgrade-off${LINE_RESULT_UPGRADE_COUPON_JPY}-jpy`,
        couponName: "LINE結果アップグレードクーポン",
      })
    : null;

  if (japaneseUpgradeCheckout && lineUpgradeCouponId) {
    lineItems = [{
      price_data: {
        currency: "jpy",
        unit_amount: LINE_RESULT_UPGRADE_LIST_PRICE_JPY,
        tax_behavior: "inclusive",
        product_data: productData,
      },
      quantity: 1,
    }];
    discounts = [{ coupon: lineUpgradeCouponId }];
    chargedAmount = RESULT_UPGRADE_PRICE_JPY;
  } else if (isStandardJapaneseCoursePurchase && japaneseCourseCouponId) {
    const pricing = JA_COURSE_CHECKOUT_PRICING[product];
    lineItems = [
      {
        price_data: {
          currency: "jpy",
          unit_amount: pricing.listAmount,
          tax_behavior: "inclusive",
          product_data: productData,
        },
        quantity: 1,
      },
    ];
    discounts = [{ coupon: japaneseCourseCouponId }];
    chargedAmount = effectivePrice;
  } else if (
    isStandardLocalizedFullAccessPurchase &&
    localizedFullAccessCouponId
  ) {
    lineItems = [
      {
        price_data: {
          currency: checkoutPricing.currency,
          unit_amount: checkoutPricing.listAmount,
          tax_behavior: "inclusive",
          product_data: productData,
        },
        quantity: 1,
      },
    ];
    discounts = [{ coupon: localizedFullAccessCouponId }];
    chargedAmount = effectivePrice;
  } else if (product === "self_report") {
    // ライトはサーバー固定の inline price_data。完全版 Price IDへのフォールバックで
    // 誤課金しないよう、自己診断商品では外部 Price IDを参照しない。
    // クーポン解決失敗時も実売価格を直接渡すので、元値を請求することはない。
    lineItems = [
      {
        price_data: {
          currency: checkoutPricing.currency,
          unit_amount: effectivePrice,
          tax_behavior: "inclusive",
          product_data: productData,
        },
        quantity: 1,
      },
    ];
    chargedAmount = effectivePrice;
  } else if (product === "premium_bundle" || inlineFullUpgrade) {
    // 完全版への差額アップグレード、プレミアムの差額購入、またはクーポン解決に
    // 失敗した通常購入は、サーバ計算済みの実売価格を直接使う。
    lineItems = [
      {
        price_data: {
          currency: checkoutPricing.currency,
          unit_amount: effectivePrice,
          tax_behavior: "inclusive",
          product_data: productData,
        },
        quantity: 1,
      },
    ];
    chargedAmount = effectivePrice;
  } else if (priceMarket !== "ko" || usesPlainKoreanFullAccessCheckout) {
    // 日本版の完全版は、paywall_versionごとにサーバ確定した実売価格を
    // inlineで表示・課金する。旧カードを開いたままの利用者にも表示額を守る。
    // 韓国版の完全版の通常購入も、同じく実売価格だけを表示する。
    lineItems = [
      {
        price_data: {
          currency: checkoutPricing.currency,
          unit_amount: effectivePrice,
          tax_behavior: "inclusive",
          product_data: productData,
        },
        quantity: 1,
      },
    ];
    chargedAmount = effectivePrice;
  } else {
    const [couponId, saleOk] = await Promise.all([
      getCouponIdCached(stripe, priceMarket),
      getSaleOkCached(stripe, priceId!, priceMarket),
    ]);
    if (!saleOk) {
      console.error(
        "[checkout/create-full-access-session] price validation failed",
        { market: priceMarket, price_id: priceId },
      );
      return NextResponse.json(
        {
          error: "price_configuration_invalid",
          code: "price_configuration_invalid",
        },
        { status: 503 },
      );
    }
    const useDiscount = !!couponId;

    // 韓国版の通常購入以外 (旧ペイウォール版など) は従来どおり、検証済みの値引き経路かPrice IDへフォールバックする。
    lineItems = useDiscount
      ? [
          {
            price_data: {
              currency: checkoutPricing.currency,
              unit_amount: checkoutPricing.listAmount,
              tax_behavior: "inclusive",
              product_data: productData,
            },
            quantity: 1,
          },
        ]
      : [{ price: priceId!, quantity: 1 }];
    discounts = useDiscount ? [{ coupon: couponId! }] : undefined;
    chargedAmount = checkoutPricing.saleAmount;
  }

  // ===== Stripe Session 作成 =====
  const automaticTaxEnabled = process.env.STRIPE_AUTOMATIC_TAX_ENABLED === "true";
  // URL の固定部分だけを除き、Stripe の置換記号とキャンセル時の署名・アンカーを残す。
  const sheetSuccessPath = successUrl.slice(checkoutBaseUrl.length);
  const sheetCancelPath = cancelUrl.slice(checkoutBaseUrl.length);
  // 群の人数が偏らないよう、シートを使える条件は群を決める前にまとめて確かめる。
  const { useSheet, metadata: checkoutUiMetadata } = checkoutUiAssignment({
    eligible:
      body.supports_sheet === true &&
      usesPlainJapaneseFullAccessCheckout && checkoutLocale === "ja" &&
      !!ownerToken && !paypayRedirect && !embedded && !automaticTaxEnabled &&
      sheetSuccessPath.length <= 500 && sheetCancelPath.length <= 500,
    userId,
    fallback: body.sheet_fallback === true,
  });
  const paymentMetadata = {
    ...(useSheet
      ? { payment_method: "sheet", checkout_ui: "sheet" }
      : { payment_method: paypayRedirect ? "paypay" : embedded ? "card_embedded" : "redirect" }),
    ...checkoutUiMetadata,
  };

  // クライアントのバッファ送信とは独立した、サーバー正本のCheckout受付イベント。
  // CTAイベントがページ遷移で欠けても、Stripe作成数を上回る入口を必ず残す。
  // 記録はStripeの呼び出しより先に始め、完了はStripeの作成と同時に待つ
  // （DBとの往復1回ぶん、決済画面へ進むのが早くなる）。この処理は失敗しても例外を投げない。
  const requestEventRecorded = (async () => {
    if (!allowAds) return;
    try {
      const { error: requestEventError } = await supabaseAdmin
        .from("events")
        .insert({
          event_name: "checkout_requested",
          owner_token: buyer?.owner_token ?? null,
          locale: checkoutLocale,
          metadata: {
            checkout_attempt_id: checkoutAttemptId,
            guest: !userId,
            user_id: userId,
            product,
            upgrade_from: upgradeFrom,
            source: paywallSource,
            paywall_version: paywallVersion,
            ...regionalOfferMetadata,
            ...(isResultUpgradeCheckout
              ? { offer_version: resultUpgradeOfferVersion, ...(lineUpgradeCheckout ? { sales_channel: "line", sales_channel_version: LINE_RESULT_UPGRADE_OFFER_VERSION, line_user_id: lineBuyer!.lineUserId } : {}) }
              : {}),
            placement: paywallPlacement,
            return_to: returnTo,
            locale: checkoutLocale,
            stripe_mode: process.env.STRIPE_SECRET_KEY?.startsWith("sk_live_")
              ? "live"
              : "test",
            ...paymentMetadata,
          },
        });
      if (requestEventError && requestEventError.code !== "23505") {
        console.error(
          "[checkout/create-full-access-session] request event insert failed:",
          { checkout_attempt_id: checkoutAttemptId, error: requestEventError.message },
        );
      }
    } catch (error) {
      console.error(
        "[checkout/create-full-access-session] request event insert threw:",
        {
          checkout_attempt_id: checkoutAttemptId,
          error: error instanceof Error ? error.message : String(error),
        },
      );
    }
  })();

  let stripeSession;
  let stripeCreateMs = 0;
  try {
    const sessionParams: CheckoutSessionCreateParams = {
      mode: "payment", // 買い切り (subscription ではない)
      line_items: lineItems,
      ...(regionalQuote
        ? { currency: checkoutPricing.currency, adaptive_pricing: { enabled: false } }
        : {}),
      // 通常のリダイレクトでは payment_method_types は固定せず、Stripe Dashboard で有効な決済手段を
      // 通貨・国・端末に応じて動的表示する。韓国では現地カード、Kakao Pay、
      // Naver Pay、Samsung Pay、PAYCO をDashboard側で有効化する。
      ...(automaticTaxEnabled
        ? {
            automatic_tax: { enabled: true },
            billing_address_collection: "required" as const,
          }
        : {}),
      ...(discounts ? { discounts } : {}),
      ...(userId ? { client_reference_id: userId } : {}),
      ...(customerEmail ? { customer_email: customerEmail } : {}),
      // 左上のストア記号を、サイトと同じカラフルな丸ロゴへ置き換える。
      ...(!useSheet && BASE_URL.startsWith("https://")
        ? {
            branding_settings: {
              // Stripeアカウント共通の公開名に依存せず、各言語の店舗名を表示する。
              // 英語版は従来どおりアカウント既定の店舗名を維持する。
              ...(checkoutLocale === "ja"
                ? { display_name: "ワタシのトリセツ" }
                : checkoutLocale === "ko"
                  ? { display_name: "앨리스 진단" }
                  : checkoutLocale === "id"
                    ? { display_name: "Alice Personalities" }
                  : {}),
              icon: {
                type: "url" as const,
                url: `${BASE_URL}/icon.png`,
              },
            },
          }
        : {}),
      // 支払い直前の補足コピーがある商品だけ表示する。
      ...(!useSheet && submitMessage
        ? {
            custom_text: {
              submit: {
                message: submitMessage,
              },
            },
          }
        : {}),
      // webhook は商品キーで分岐。user_id があればその行、無ければ (guest=1)
      // Stripe 確定 email をキーに紐付ける (email or id・email 優先)。
      metadata: {
        checkout_attempt_id: checkoutAttemptId,
        user_id: userId ?? "",
        owner_token: ownerToken,
        ...checkoutUiMetadata,
        ...(useSheet ? {
          checkout_ui: "sheet",
          sheet_success_path: sheetSuccessPath,
          sheet_cancel_path: sheetCancelPath,
        } : {}),
        product,
        // サーバ側で固定し、クライアント入力には依存させない。
        // 現行の日本版・韓国版完全版は同じ権限を付与する。
        destiny_access_policy:
          product === "full_access"
            ? DESTINY_ACCESS_POLICY_FULL_INCLUDED
            : DESTINY_ACCESS_POLICY_PREMIUM_ONLY_HOSHIYOMI_FULL,
        // 現行の完全版はAliceを30回答まで利用できる。
        // 過去の1回答・5回答の完全版は記録済みpolicyで権利を維持する。
        hoshiyomi_chat_policy:
          product === "full_access"
            ? HOSHIYOMI_CHAT_POLICY_FULL_ALL_INCLUDED
            : "",
        // 現行の完全版には、3種類のタロット占いをすべて含める。
        tarot_access_policy:
          product === "full_access"
            ? TAROT_ACCESS_POLICY_FULL_INCLUDED
            : TAROT_ACCESS_POLICY_FULL_ONLY,
        // 学生向けも友達診断を含む。
        friend_access_policy: FRIEND_ACCESS_POLICY_LITE_INCLUDED,
        // 現行の完全版と日本語版学生向けプランには相性診断を含める。
        aisho_access_policy:
          product === "full_access"
            ? AISHO_ACCESS_POLICY_FULL_INCLUDED
            : product === "self_report" &&
                (checkoutLocale === "ja" || checkoutLocale === "id") &&
                usesCurrentOffer
              ? AISHO_ACCESS_POLICY_LITE_INCLUDED
              : AISHO_ACCESS_POLICY_PREMIUM_ONLY,
        upgrade_from: upgradeFrom,
        ...regionalOfferMetadata,
        ...checkoutDisplayMetadata,
        course_price_minor: String(coursePrice),
        course_price_jpy:
          checkoutPricing.currency === "jpy" ? String(coursePrice) : "",
        course_price_idr_minor:
          checkoutPricing.currency === "idr" ? String(coursePrice) : "",
        tax_behavior: "inclusive",
        automatic_tax: automaticTaxEnabled ? "1" : "0",
        guest: userId ? "0" : "1",
        email: customerEmail ?? "",
        paywall_source: paywallSource,
        paywall_version: paywallVersion,
        ...(isResultUpgradeCheckout
          ? { offer_version: resultUpgradeOfferVersion, ...(lineUpgradeCheckout ? { sales_channel: "line", sales_channel_version: LINE_RESULT_UPGRADE_OFFER_VERSION, line_user_id: lineBuyer!.lineUserId } : {}) }
          : {}),
        paywall_placement: paywallPlacement,
        return_to: returnTo,
        locale: checkoutLocale,
        ...(checkoutLocale === "en" ? { ads_consent: allowAds ? "granted" : "denied" } : {}),
        ...(ttclid ? { ttclid } : {}),
        ...(ttp ? { ttp } : {}),
      },
      locale: checkoutLocale,
      ...(useSheet
        ? {
            ui_mode: "elements" as const,
            return_url: `${checkoutBaseUrl}/api/checkout/sheet-return?session_id={CHECKOUT_SESSION_ID}`,
            // PayPay は現在の SDK の型に未収録。
            payment_method_types: ["paypay", "card"] as CheckoutSessionCreateParams["payment_method_types"],
          }
        : embedded
        ? {
            ui_mode: "embedded_page" as const,
            redirect_on_completion: "never" as const,
          }
        : {
            success_url: successUrl,
            cancel_url: cancelUrl,
            ...(paypayRedirect
              ? {
                  payment_method_types: ["paypay"] as unknown as NonNullable<
                    CheckoutSessionCreateParams["payment_method_types"]
                  >,
                }
              : {}),
          }),
    };
    const stripeCreateStartedAt = Date.now();
    stripeSession = await stripe.checkout.sessions.create(sessionParams, {
      idempotencyKey: `full-access:${checkoutAttemptId}`,
    });
    stripeCreateMs = Date.now() - stripeCreateStartedAt;
    await requestEventRecorded;
  } catch (err) {
    console.error("[checkout/create-full-access-session] Stripe error:", err);
    await requestEventRecorded;
    return NextResponse.json(
      { error: "Stripe session 作成に失敗しました" },
      { status: 500 },
    );
  }

  if (regionalQuote && (
    stripeSession.currency !== checkoutPricing.currency ||
    stripeSession.amount_total !== regionalQuote.amountMinor
  )) {
    console.error("[full-access checkout] Stripe total differs from displayed price", {
      stripe_session_id: stripeSession.id,
      market: priceMarket,
    });
    return NextResponse.json({ error: "price_configuration_invalid" }, { status: 503 });
  }

  // 課金ファネル計測: Stripe Checkout 到達。Session 作成後なので計測失敗で
  // Checkout 自体は止めないが、必ず構造化ログへ残して欠損を検知可能にする。
  // 記録する中身（処理時間を含む）は応答の前に確定させ、DBへの書き込みは応答を返したあとに行う
  // （DBとの往復1回ぶん、決済画面へ進むのが早くなる）。
  const sessionCreatedEvent = {
    event_name: "checkout_session_created",
    owner_token: buyer?.owner_token ?? null,
    locale: checkoutLocale,
    metadata: {
      checkout_attempt_id: checkoutAttemptId,
      guest: userId ? false : true,
      user_id: userId,
      stripe_session_id: stripeSession.id,
      product,
      upgrade_from: upgradeFrom,
      charged_amount: chargedAmount,
      charged_currency: checkoutPricing.currency,
      // 受付(POST開始)→Session作成完了のサーバー処理時間と、うち
      // Stripe API呼び出しの所要時間。遅延調査用で、挙動には影響しない。
      server_duration_ms: Date.now() - requestReceivedAt,
      stripe_create_ms: stripeCreateMs,
      // この決済画面が受け付ける支払い方法の一覧（Stripeが作成時に確定して返す値）と、
      // その元になった管理画面の設定のID。PayPay などが全員の画面で使えるかの調査用で、挙動には影響しない。
      // 端末や地域で実際の表示がさらに絞られる分（Apple Pay など）は、ここには表れない。
      available_payment_methods: stripeSession.payment_method_types ?? [],
      payment_method_configuration_id:
        stripeSession.payment_method_configuration_details?.id ?? null,
      ...regionalOfferMetadata,
      ...checkoutDisplayMetadata,
      source: paywallSource,
      paywall_version: paywallVersion,
      ...(isResultUpgradeCheckout
        ? { offer_version: resultUpgradeOfferVersion, ...(lineUpgradeCheckout ? { sales_channel: "line", sales_channel_version: LINE_RESULT_UPGRADE_OFFER_VERSION, line_user_id: lineBuyer!.lineUserId } : {}) }
        : {}),
      placement: paywallPlacement,
      return_to: returnTo,
      locale: checkoutLocale,
      ...paymentMetadata,
      stripe_mode: stripeSession.livemode ? "live" : "test",
    },
  };
  after(async () => {
    if (!allowAds) return;
    try {
      const { error: eventError } = await supabaseAdmin.from("events").insert(sessionCreatedEvent);
      if (eventError) {
        console.error(
          "[checkout/create-full-access-session] checkout event insert failed:",
          { stripe_session_id: stripeSession.id, error: eventError.message },
        );
      }
    } catch (error) {
      console.error(
        "[checkout/create-full-access-session] checkout event insert threw:",
        {
          stripe_session_id: stripeSession.id,
          error: error instanceof Error ? error.message : String(error),
        },
      );
    }
  });

  // amount / currency は実売価格の参考値。実課金額はサーバが確定する。
  // 旧クライアント (キャッシュ済みJS) がこのフィールドを読むため応答からは外さない。
  const response = NextResponse.json({
    sessionId: stripeSession.id,
    ...(useSheet
      ? {
          clientSecret: stripeSession.client_secret,
          checkoutUi: "sheet",
          emailKnown: !!customerEmail,
          completeUrl: `/api/checkout/sheet-return?session_id=${stripeSession.id}`,
        }
      : embedded
      ? { clientSecret: stripeSession.client_secret }
      : { url: stripeSession.url }),
    amount:
      checkoutPricing.currency === "usd" || checkoutPricing.currency === "idr"
        ? chargedAmount / 100
        : chargedAmount,
    currency: checkoutPricing.currency.toUpperCase(),
  });
  // Set this only after Checkout succeeds; a later non-Korean Checkout clears it.
  response.cookies.set(checkoutCommerceDisclosureCookie(
    checkoutLocale,
    request.nextUrl.protocol === "https:",
  ));
  return response;
}
