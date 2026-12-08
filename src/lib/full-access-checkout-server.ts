import "server-only";

import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import {
  FULL_ACCESS_COUPON_TEST_END_AT,
  FULL_ACCESS_COUPON_TEST_START_AT,
  FULL_ACCESS_COUPON_TEST_VERSION,
  FULL_ACCESS_COUPON_TEST_V2_END_AT,
  FULL_ACCESS_COUPON_TEST_V2_START_AT,
  FULL_ACCESS_COUPON_TEST_V2_VERSION,
  FULL_ACCESS_PRICE_TEST_980_END_AT,
  FULL_ACCESS_PRICE_TEST_980_START_AT,
  FULL_ACCESS_PRICE_TEST_980_VERSION,
  FULL_ACCESS_PRICE_TEST_499_END_AT,
  FULL_ACCESS_PRICE_TEST_499_START_AT,
  FULL_ACCESS_PRICE_TEST_499_VERSION,
  FULL_ACCESS_PRICE_TEST_ABC_START_AT,
  FULL_ACCESS_PRICE_TEST_ABC_VERSION,
  FULL_ACCESS_PRICE_TEST_END_AT,
  FULL_ACCESS_PRICE_TEST_PAUSE_END_AT,
  FULL_ACCESS_PRICE_TEST_PAUSE_START_AT,
  FULL_ACCESS_PRICE_TEST_START_AT,
  FULL_ACCESS_PRICE_TEST_VERSION,
} from "@/lib/access-products";
import { fullAccessMarketForCountry, type JaFullAccessPriceArm } from "@/lib/full-access-pricing";
import { hasPlatformRequestCountry, platformRequestCountry } from "@/lib/request-country";
import { getSession } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabase-server";

export type FullAccessBuyer = { id: string; email: string | null; owner_token: string | null };

export function fullAccessMarketForRequest(request: NextRequest) {
  // ローカル開発だけ、DEV_IP_COUNTRY（例: JP）で接続元の国を指定できる。本番ビルドでは無視する。
  const onPlatform = hasPlatformRequestCountry();
  const devCountry =
    process.env.NODE_ENV !== "production" && !onPlatform
      ? process.env.DEV_IP_COUNTRY?.trim().toUpperCase() || null
      : null;
  return fullAccessMarketForCountry(onPlatform ? platformRequestCountry(request) : devCountry);
}

export async function resolveFullAccessBuyer(
  request: NextRequest,
  ownerToken: string,
): Promise<FullAccessBuyer | null> {
  if (ownerToken) {
    const { data } = await supabaseAdmin
      .from("users")
      .select("id, email, owner_token")
      .eq("owner_token", ownerToken)
      .maybeSingle();
    if (data) return data as FullAccessBuyer;
  }
  const session = await getSession(request);
  return session
    ? { id: session.id, email: session.email, owner_token: session.owner_token }
    : null;
}

// ===== 日本円の完全版の価格テスト（FULL_ACCESS_PRICE_TEST_VERSION） =====
// 開始時刻から終了時刻までに初めて診断した人だけを対象に、ユーザーIDから半々に固定で分ける。
// 同じ人は、どのページ・どの端末から見ても同じ額になる。見積もりAPIと決済APIは必ずこの判定を共有する。
export type JaFullAccessPriceAssignment = {
  arm: JaFullAccessPriceArm;
  /** テストの対象者（開始後に診断した人）か。対象外の人は control と同じ¥499だが、集計では分ける。 */
  enrolled: boolean;
  /**
   * 対象者のとき、どのテストのどの群か（決済の記録用）。2つの額のテストは control＝安い方、test＝高い方。
   * 3つの額のテストは control＝¥699、test_980＝¥980、test_299＝¥299。
   * クーポンの額のテストは control＝¥1,499 − ¥800、test＝¥1,699 − ¥1,000（請求額はどちらも¥699）。
   * ¥699 と ¥499 のテスト（FULL_ACCESS_PRICE_TEST_499_VERSION）は control＝今の¥699、test＝¥499。
   */
  test?: { version: string; arm: "control" | "test" | "test_980" | "test_299" };
};

const NOT_ENROLLED: JaFullAccessPriceAssignment = { arm: "control", enrolled: false };
// 2026-11-25の本人判断: 価格テストを打ち切った時点（終了時刻。本番反映の時点）からは、日本円の完全版を全員 ¥699
// （通常価格¥1,499 − ¥800。テストの¥699の群と同じ見せ方）にする。テストの対象者ではないので enrolled は false。
const STANDARD_699: JaFullAccessPriceAssignment = { arm: "test", enrolled: false };
// ローカル開発だけ、DEV_FULL_ACCESS_PRICE_TEST_START_AT で開始時刻を前倒しして両方の群を試せる。本番ビルドでは無視する。
const devPriceTestStartAt =
  process.env.NODE_ENV !== "production" && process.env.VERCEL !== "1"
    ? process.env.DEV_FULL_ACCESS_PRICE_TEST_START_AT?.trim() || null
    : null;
const PRICE_TEST_START_MS = Date.parse(devPriceTestStartAt ?? FULL_ACCESS_PRICE_TEST_START_AT);
const PRICE_TEST_END_MS = Date.parse(FULL_ACCESS_PRICE_TEST_END_AT);
const PRICE_TEST_PAUSE_START_MS = Date.parse(FULL_ACCESS_PRICE_TEST_PAUSE_START_AT);
const PRICE_TEST_PAUSE_END_MS = Date.parse(FULL_ACCESS_PRICE_TEST_PAUSE_END_AT);

// 終了時刻を過ぎたら、テストは自動で止まる。終了前に環境変数で止めたときは全員 ¥499。
function priceTestEnabled() {
  return process.env.FULL_ACCESS_PRICE_TEST !== "off" && Date.now() < PRICE_TEST_END_MS;
}

// ===== 次の価格テスト（FULL_ACCESS_PRICE_TEST_980_VERSION。¥699 と ¥980） =====
// ローカル開発だけ、DEV_FULL_ACCESS_PRICE_TEST_980_START_AT で開始時刻を前倒しして両方の群を試せる。本番ビルドでは無視する。
const devPriceTest980StartAt =
  process.env.NODE_ENV !== "production" && process.env.VERCEL !== "1"
    ? process.env.DEV_FULL_ACCESS_PRICE_TEST_980_START_AT?.trim() || null
    : null;
const PRICE_TEST_980_START_MS = Date.parse(devPriceTest980StartAt ?? FULL_ACCESS_PRICE_TEST_980_START_AT);
const PRICE_TEST_980_END_MS = Date.parse(FULL_ACCESS_PRICE_TEST_980_END_AT);

// 開始時刻から終了時刻のあいだだけ動く。環境変数で止められる。全員を¥499に戻しているあいだも動かさない。
function priceTest980Enabled() {
  const now = Date.now();
  return process.env.FULL_ACCESS_PRICE_TEST_980 !== "off" && process.env.FULL_ACCESS_JA_PRICE !== "499" &&
    now >= PRICE_TEST_980_START_MS && now < PRICE_TEST_980_END_MS;
}

// ===== 3つの額のテスト（FULL_ACCESS_PRICE_TEST_ABC_VERSION。¥699・¥980・¥299） =====
// 上の ¥699 と ¥980 のテストの途中から、新しく診断する人を3等分する。終了時刻と止め方（FULL_ACCESS_PRICE_TEST_980=off）は共通。
// ローカル開発だけ、DEV_FULL_ACCESS_PRICE_TEST_ABC_START_AT で開始時刻を前倒しできる。本番ビルドでは無視する。
const devPriceTestAbcStartAt =
  process.env.NODE_ENV !== "production" && process.env.VERCEL !== "1"
    ? process.env.DEV_FULL_ACCESS_PRICE_TEST_ABC_START_AT?.trim() || null
    : null;
const PRICE_TEST_ABC_START_MS = Date.parse(devPriceTestAbcStartAt ?? FULL_ACCESS_PRICE_TEST_ABC_START_AT);

// ===== クーポンの額のテスト（FULL_ACCESS_COUPON_TEST_VERSION。請求額は¥699のまま、¥800クーポンと¥1,000クーポン） =====
// ローカル開発だけ、DEV_FULL_ACCESS_COUPON_TEST_START_AT で開始時刻を前倒しして両方の群を試せる。本番ビルドでは無視する。
const devCouponTestStartAt =
  process.env.NODE_ENV !== "production" && process.env.VERCEL !== "1"
    ? process.env.DEV_FULL_ACCESS_COUPON_TEST_START_AT?.trim() || null
    : null;
const COUPON_TEST_START_MS = Date.parse(devCouponTestStartAt ?? FULL_ACCESS_COUPON_TEST_START_AT);
const COUPON_TEST_END_MS = Date.parse(FULL_ACCESS_COUPON_TEST_END_AT);

// 開始時刻から終了時刻のあいだだけ動く。環境変数で止められる。全員を¥499に戻しているあいだも動かさない。
function couponTestEnabled() {
  const now = Date.now();
  return process.env.FULL_ACCESS_COUPON_TEST !== "off" && process.env.FULL_ACCESS_JA_PRICE !== "499" &&
    now >= COUPON_TEST_START_MS && now < COUPON_TEST_END_MS;
}

const devCouponTestV2StartAt =
  process.env.NODE_ENV !== "production" && process.env.VERCEL !== "1"
    ? process.env.DEV_FULL_ACCESS_COUPON_TEST_V2_START_AT?.trim() || null
    : null;
const COUPON_TEST_V2_START_MS = Date.parse(devCouponTestV2StartAt ?? FULL_ACCESS_COUPON_TEST_V2_START_AT);
const COUPON_TEST_V2_END_MS = Date.parse(FULL_ACCESS_COUPON_TEST_V2_END_AT);

function couponTestV2Enabled() {
  const now = Date.now();
  return process.env.FULL_ACCESS_COUPON_TEST_V2 !== "off" && process.env.FULL_ACCESS_JA_PRICE !== "499" &&
    now >= COUPON_TEST_V2_START_MS && now < COUPON_TEST_V2_END_MS;
}

// ===== ¥699 と ¥499 の価格テスト（FULL_ACCESS_PRICE_TEST_499_VERSION） =====
// ローカル開発だけ、DEV_FULL_ACCESS_PRICE_TEST_499_START_AT で開始時刻を前倒しして両方の群を試せる。本番ビルドでは無視する。
const devPriceTest499StartAt =
  process.env.NODE_ENV !== "production" && process.env.VERCEL !== "1"
    ? process.env.DEV_FULL_ACCESS_PRICE_TEST_499_START_AT?.trim() || null
    : null;
const PRICE_TEST_499_START_MS = Date.parse(devPriceTest499StartAt ?? FULL_ACCESS_PRICE_TEST_499_START_AT);
const PRICE_TEST_499_END_MS = Date.parse(FULL_ACCESS_PRICE_TEST_499_END_AT);

// 開始時刻から終了時刻のあいだだけ動く。環境変数で止められる。全員を¥499に戻しているあいだも動かさない。
function priceTest499Enabled() {
  const now = Date.now();
  return process.env.FULL_ACCESS_PRICE_TEST_499 !== "off" && process.env.FULL_ACCESS_JA_PRICE !== "499" &&
    now >= PRICE_TEST_499_START_MS && now < PRICE_TEST_499_END_MS;
}

function couponTestAssignment(version: string, userId: string): JaFullAccessPriceAssignment {
  const digest = createHash("sha256").update(`${version}:${userId}`).digest();
  return digest[0] % 2 === 0
    ? { arm: "test", enrolled: true, test: { version, arm: "control" } }
    : { arm: "test1000", enrolled: true, test: { version, arm: "test" } };
}

// テストの対象外の人・テストが止まっているときの額。終了時刻までは従来の¥499、終了時刻からは全員¥699。
// ¥499に戻すときは、環境変数 FULL_ACCESS_JA_PRICE=499 を設定して再デプロイする。
function standardAssignment(): JaFullAccessPriceAssignment {
  return Date.now() >= PRICE_TEST_END_MS && process.env.FULL_ACCESS_JA_PRICE !== "499" ? STANDARD_699 : NOT_ENROLLED;
}

export function jaFullAccessPriceAssignmentForUser(
  userId: string,
  diagnosisCompletedAt: string | null | undefined,
): JaFullAccessPriceAssignment {
  if (priceTest980Enabled()) {
    // 開始後に初めて診断した人だけが対象。開始前に診断した人は¥699のまま。
    const completed980Ms = diagnosisCompletedAt ? Date.parse(diagnosisCompletedAt) : Number.NaN;
    if (!Number.isFinite(completed980Ms) || completed980Ms < PRICE_TEST_980_START_MS) return standardAssignment();
    // 3つの額のテストの開始後に初めて診断した人は、3等分する。それより前の人は下の半々のまま。
    if (process.env.FULL_ACCESS_PRICE_TEST_ABC !== "off" && completed980Ms >= PRICE_TEST_ABC_START_MS) {
      const bucket = createHash("sha256").update(`${FULL_ACCESS_PRICE_TEST_ABC_VERSION}:${userId}`).digest().readUInt32BE(0) % 3;
      if (bucket === 0) return { arm: "test", enrolled: true, test: { version: FULL_ACCESS_PRICE_TEST_ABC_VERSION, arm: "control" } };
      return bucket === 1
        ? { arm: "test980", enrolled: true, test: { version: FULL_ACCESS_PRICE_TEST_ABC_VERSION, arm: "test_980" } }
        : { arm: "test299", enrolled: true, test: { version: FULL_ACCESS_PRICE_TEST_ABC_VERSION, arm: "test_299" } };
    }
    const digest980 = createHash("sha256").update(`${FULL_ACCESS_PRICE_TEST_980_VERSION}:${userId}`).digest();
    return digest980[0] % 2 === 0
      ? { arm: "test", enrolled: true, test: { version: FULL_ACCESS_PRICE_TEST_980_VERSION, arm: "control" } }
      : { arm: "test980", enrolled: true, test: { version: FULL_ACCESS_PRICE_TEST_980_VERSION, arm: "test" } };
  }
  if (couponTestEnabled()) {
    // 開始後に初めて診断した人だけが対象。開始前に診断した人は ¥1,499 − ¥800 のまま。請求額はどちらの群も¥699。
    const completedCouponMs = diagnosisCompletedAt ? Date.parse(diagnosisCompletedAt) : Number.NaN;
    if (!Number.isFinite(completedCouponMs) || completedCouponMs < COUPON_TEST_START_MS) return standardAssignment();
    return couponTestAssignment(FULL_ACCESS_COUPON_TEST_VERSION, userId);
  }
  if (couponTestV2Enabled()) {
    const completedMs = diagnosisCompletedAt ? Date.parse(diagnosisCompletedAt) : Number.NaN;
    return completedMs >= COUPON_TEST_V2_START_MS && completedMs < COUPON_TEST_V2_END_MS
      ? couponTestAssignment(FULL_ACCESS_COUPON_TEST_V2_VERSION, userId)
      : standardAssignment();
  }
  if (priceTest499Enabled()) {
    // 期間中に初めて診断した人だけが対象。開始前に診断した人は¥699のまま。
    const completed499Ms = diagnosisCompletedAt ? Date.parse(diagnosisCompletedAt) : Number.NaN;
    if (!(completed499Ms >= PRICE_TEST_499_START_MS && completed499Ms < PRICE_TEST_499_END_MS)) return standardAssignment();
    // 画面と決済の群は、test＝¥699 の見せ方、control＝¥499 の見せ方。記録の群は control＝今の¥699、test＝¥499。
    const digest499 = createHash("sha256").update(`${FULL_ACCESS_PRICE_TEST_499_VERSION}:${userId}`).digest();
    return digest499[0] % 2 === 0
      ? { arm: "test", enrolled: true, test: { version: FULL_ACCESS_PRICE_TEST_499_VERSION, arm: "control" } }
      : { arm: "control", enrolled: true, test: { version: FULL_ACCESS_PRICE_TEST_499_VERSION, arm: "test" } };
  }
  if (!priceTestEnabled() || !diagnosisCompletedAt) return standardAssignment();
  const completedMs = Date.parse(diagnosisCompletedAt);
  if (!Number.isFinite(completedMs) || completedMs < PRICE_TEST_START_MS) return NOT_ENROLLED;
  // 延長の反映をまたいだ1時間に診断した人は対象外（その間は全員 ¥499 を見ている）。
  if (completedMs >= PRICE_TEST_PAUSE_START_MS && completedMs < PRICE_TEST_PAUSE_END_MS) return NOT_ENROLLED;
  const digest = createHash("sha256").update(`${FULL_ACCESS_PRICE_TEST_VERSION}:${userId}`).digest();
  const arm = digest[0] % 2 === 0 ? "control" : "test";
  return { arm, enrolled: true, test: { version: FULL_ACCESS_PRICE_TEST_VERSION, arm } };
}

/** 決済API用: 特定済みの購入者の群を引く。DBを読めないときは例外（呼び出し側で503にする）。 */
export async function resolveJaFullAccessPriceAssignment(
  buyer: Pick<FullAccessBuyer, "id"> | null,
): Promise<JaFullAccessPriceAssignment> {
  if (!(priceTestEnabled() || priceTest980Enabled() || couponTestEnabled() || couponTestV2Enabled() || priceTest499Enabled()) || !buyer) return standardAssignment();
  const { data, error } = await supabaseAdmin
    .from("users")
    .select("id, diagnosis_completed_at")
    .eq("id", buyer.id)
    .maybeSingle();
  if (error) throw new Error("price test assignment lookup failed");
  return data
    ? jaFullAccessPriceAssignmentForUser(data.id as string, data.diagnosis_completed_at as string | null)
    : standardAssignment();
}

/**
 * 見積もりAPI用: resolveFullAccessBuyer と同じ順（owner_token の本人 → ログイン中の本人）で
 * 購入者を特定して群を引く。owner_token があれば users を1回読むだけで済ませる。
 */
export async function resolveJaFullAccessPriceAssignmentForRequest(
  request: NextRequest,
  ownerToken: string,
): Promise<JaFullAccessPriceAssignment> {
  if (!(priceTestEnabled() || priceTest980Enabled() || couponTestEnabled() || couponTestV2Enabled() || priceTest499Enabled())) return standardAssignment();
  if (ownerToken) {
    const { data, error } = await supabaseAdmin
      .from("users")
      .select("id, diagnosis_completed_at")
      .eq("owner_token", ownerToken)
      .maybeSingle();
    if (error) throw new Error("price test assignment lookup failed");
    if (data) {
      return jaFullAccessPriceAssignmentForUser(data.id as string, data.diagnosis_completed_at as string | null);
    }
  }
  const session = await getSession(request);
  return resolveJaFullAccessPriceAssignment(session ? { id: session.id } : null);
}
