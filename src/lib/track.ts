import type {
  LineAliceClientEventName,
  LineAliceTrackingMetadata,
} from "@/lib/line-alice-analytics";
import { canMeasure, maskOwnerTokenInPath } from "@/lib/third-party-measurement";

let sessionId: string | null = null;

// セッションID (2026-07-13 改修):
//   旧実装は sessionStorage (タブ単位) で、同一ユーザーがタブ/アプリ内ブラウザを
//   またぐたびに別セッションになり「診断開始が過大・完了率が過小」に系統的に歪んでいた。
//   → localStorage + 30分スライディング有効期限 (GA と同じ「訪問」定義) に変更。
//   ストレージ不可の環境でも例外で計測全体が死なないよう、全体を try/catch し
//   メモリ内 fallback ID で送信は続ける (旧実装は例外で fetch まで届かなかった)。
const SESSION_KEY = "torisetsu_session_v2";
const SESSION_TTL_MS = 30 * 60 * 1000;

function newId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    // insecure context 等で crypto.randomUUID が無い環境の保険
    return `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

function getSessionId(): string {
  const now = Date.now();
  try {
    if (!sessionId) {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { id?: string; t?: number };
        if (
          typeof parsed.id === "string" &&
          typeof parsed.t === "number" &&
          now - parsed.t < SESSION_TTL_MS
        ) {
          sessionId = parsed.id;
        }
      }
    }
    if (!sessionId) sessionId = newId();
    // スライディング更新 (最後の活動から30分でセッション切れ)
    localStorage.setItem(SESSION_KEY, JSON.stringify({ id: sessionId, t: now }));
    return sessionId;
  } catch {
    // ストレージ遮断環境: メモリ内IDで送信だけは続ける (イベント全欠落を防ぐ)
    if (!sessionId) sessionId = newId();
    return sessionId;
  }
}

export function isPreviewMode(): boolean {
  try {
    if (typeof window === "undefined") return false;
    if (sessionStorage.getItem("torisetsu_preview") === "1") return true;
    if (new URLSearchParams(window.location.search).get("preview") === "true") {
      sessionStorage.setItem("torisetsu_preview", "1");
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

// ===== 計測イベントの正規名カタログ (single source of truth) =====
// CLAUDE.md の KPI 規約名に統一する。新規イベントを足すときはまずここに追記し、
// 数値画面 (/internal/numbers) の集計が読む名前と必ず一致させること。
//
//   top_viewed                  トップページ表示 (metadata.locale/page)
//   top_cta_clicked             トップ→診断 CTA (metadata.locale/destination)
//   about_viewed                /about 表示 (metadata.page/entry/source/medium/campaign) ※trackViaApi 経由
//   diagnosis_started            自己診断の開始
//   diagnosis_question_answered  設問到達 (metadata.questionIndex) ※内部計測
//   diagnosis_completed          自己診断の完了 (metadata.typeId/fullCode)
//   friend_landing_viewed        友達招待ページ到達 (inviteCode)
//   friend_answer_started        友達回答の開始            (旧 friend_v2_started)
//   friend_answer_completed      友達回答の完了            (旧 friend_v2_completed)
//   friend_to_diagnosis_clicked  友達→自分も診断 CTA       (旧 friend_v2_self_cta_clicked)
//   friend_to_diagnosis_invite_clicked 本人が回答済みの友達へ自己診断を案内
//   friend_invite_clicked        自分の結果から友達を招待  (旧 share_clicked kind:friend_invite)
//   share_clicked                拡散シェア (metadata.kind: character | brag)
//   share_ui_shown               自己結果のシェアモーダル表示
//   share_landing_viewed         自己結果シェアの /share/[code] 到達
//   share_to_diagnosis_clicked   /share/[code] → 自己診断 CTA
//   result_viewed                結果(/me)の初回表示 (metadata.friendCount/funnelVersion, ownerToken)
//   result_revisited             結果(/me)の再訪 (ownerToken)
//   tako_viewed                  本人の友達診断ページ (/tako/[token]) 到達 (ownerToken)
//   tako_invite_ui_shown         招待送信UIの露出 (metadata.surface: locked_gate / sticky_modal / tako_unlocked / send_sheet)
//                                surface: "invite_return" は露出ではなく、送るボタンを押したあとに
//                                ページを離れたか・戻ったかの記録 (lib/invite-send-measure.ts、2026-11-30)。
//   unmei_nav_badge_shown        課金後「運命」未確認バッジ表示 (ownerToken)
//   unmei_nav_badge_clicked      未確認バッジ付き「運命」タップ (ownerToken)
//   unmei_lp_view                運命の設計図LP表示 (metadata.product)
//   unmei_purchase_start         運命の設計図の購入開始 (metadata.product)
//   unmei_reading_view           運命の設計図の鑑定表示
//   unmei_checkout_step_view      埋め込み決済ステップ表示
//   unmei_purchase_complete_embedded 埋め込み決済完了
//   hoshiyomi_page_viewed         Aliceページ表示 (metadata.access_state/surface)
//   hoshiyomi_paywall_opened      Aliceの未解放送信で購入カードを開いた
//   hoshiyomi_message_sent        Aliceへのメッセージ送信
//   hoshiyomi_response_completed  Aliceの応答表示完了
//   hoshiyomi_response_failed     Aliceの応答失敗
//   line_alice_card_viewed         LINE導線カード表示 (metadata.source/variant)
//   line_alice_add_friend_clicked  LINE友だち追加CTAクリック
//   line_alice_link_code_requested 連携コード発行開始
//   line_alice_link_code_issued    連携コード発行成功
//   line_alice_link_code_failed    連携コード発行失敗
//
// ----- 課金ファネル (2026-07-13 追加) -----
//   paywall_viewed               課金カードの表示到達 (metadata.page/variant/paywall_version, ownerToken)
//   paywall_plan_viewed          3コースのうち中央表示されたコース (metadata.product/placement)
//                                placement: "treasure" は完全版の宝箱の中の進み具合 (2026-11-25)。
//                                metadata.step = chest_opened / coupon_received / closed、
//                                closed には stage (chest / coupon / offer) と offer_ms を付ける。
//                                新しいイベント名にしないのは、受け口の許可リスト (DB) を変えずに済ませるため。
//   paywall_scroll_clicked       課金カードへの誘導クリック (metadata.source/page)
//   purchase_cta_clicked         購入CTAクリック信号 ※クライアント発行、欠損監視用
//   checkout_requested           Checkout要求受付 ※サーバ発行 (metadata.checkout_attempt_id)
//   checkout_session_created     Stripe Checkout 作成 ※サーバ発行 (metadata.source/guest)
//   checkout_cancelled           Stripeから購入元へ戻った ※サーバ発行・試行IDで冪等
//   purchase_completed           決済完了 ※サーバ発行 (metadata.source)・stripe_session_id で冪等
//
// ⚠️ 旧名 friend_v2_* / share_clicked(kind:friend_invite) は既存 DB 行に残るため、
//    stats 側は当面 .in([新, 旧]) で両方集計する。

// ===== 送信経路 (2026-07-20 改修: Vercel コスト削減) =====
// 旧実装はイベントごとに /api/event へ POST しており、1イベント = 1 Function 起動 +
// 1 Edge Request + Observability Events 数件が課金されていた (特に
// diagnosis_question_answered は診断1回で50発火)。
// → クライアントでバッファリングし、Supabase RPC へ anon key で直接まとめて送る。
//   Vercel を一切経由しない。バッチ上限・入力検証・IP/セッション単位の制限は
//   ingest_client_events RPC が担い、anon から events テーブルへの直接 INSERT は許可しない。
// env 未設定環境 (万一) では旧 /api/event へ1件ずつフォールバックする。
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

type EventRow = {
  event_name: string;
  session_id: string | null;
  invite_code: string | null;
  owner_token: string | null;
  locale: "ja" | "ko" | "en" | "id";
  metadata: Record<string, unknown>;
};

const FLUSH_MAX = 10; // これ以上溜まったら即時送信
const FLUSH_DELAY_MS = 2000; // バッファ先頭イベントからの最大送信待ち

let buffer: EventRow[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let unloadFlushHooked = false;
let directSupabaseUnavailable = false;

function shouldUseLegacyFallback(status: number): boolean {
  // RPC 未適用 (404) や Supabase 障害 (5xx) のときだけ保険経路を使う。
  // 入力拒否・認証拒否・レート制限は意図した破棄なので、
  // /api/event へ逆流させない。
  return status === 404 || status >= 500;
}

function sendToSupabase(rows: EventRow[]) {
  const body = JSON.stringify({ p_events: rows });
  fetch(`${SUPABASE_URL}/rest/v1/rpc/ingest_client_events`, {
    method: "POST",
    // keepalive: ページ離脱 (pagehide/visibilitychange) 中でもリクエストを生かす。
    // sendBeacon はヘッダー付与不可で PostgREST の JSON insert と相性が悪いため、
    // keepalive fetch に一本化する (上限 64KB、バッチ10件なら余裕)。
    keepalive: body.length < 60_000,
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_ANON_KEY!,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    },
    body,
  })
    .then((res) => {
      if (!res.ok && shouldUseLegacyFallback(res.status)) {
        directSupabaseUnavailable = true;
        rows.forEach(sendToLegacyApi);
      }
    })
    .catch(() => {
      // DNS・通信遮断など fetch 自体が失敗した場合もイベントを失わない。
      // 同じページ内では以後 Supabase 直送を試さず、失敗リクエストの連発も防ぐ。
      directSupabaseUnavailable = true;
      rows.forEach(sendToLegacyApi);
    });
}

// 旧経路 (Vercel Function)。Supabase env が無い／直送できない環境の保険として使う。
function sendToLegacyApi(row: EventRow) {
  if (!canMeasure()) return;
  fetch("/api/event", {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      eventName: row.event_name,
      sessionId: row.session_id,
      inviteCode: row.invite_code,
      ownerToken: row.owner_token,
      locale: row.locale,
      metadata: row.metadata,
    }),
  }).catch(() => {});
}

/**
 * 1件だけ、Vercel の API (/api/event) 経由で記録する。
 *
 * ふだんの track() は Supabase の受け口 (ingest_client_events) へまとめて送るが、そちらは
 * イベント名を DB 側の許可リストで絞っていて、リストに無い名前が1件でも混ざると同じまとまりの
 * 記録がすべて捨てられる。DB を変えずに新しい名前を足したいとき (件数の少ない記録に限る) に、
 * ほかの記録と混ぜずにこの経路で送る。名前は /api/event の CLIENT_EVENT_NAMES に足しておく。
 */
export function trackViaApi(
  eventName: string,
  metadata: Record<string, string | number | boolean | null> = {},
) {
  try {
    if (typeof window === "undefined" || !canMeasure() || isPreviewMode()) return;
    const pathname = window.location.pathname;
    const locale = pathname.startsWith("/ko")
      ? "ko"
      : pathname.startsWith("/en")
        ? "en"
        : pathname.startsWith("/id")
          ? "id"
          : "ja";
    sendToLegacyApi({
      event_name: eventName,
      session_id: getSessionId(),
      invite_code: null,
      owner_token: null,
      locale,
      metadata: { ...metadata, locale },
    });
  } catch {
    // tracking never blocks UX
  }
}

function flush() {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (!canMeasure()) buffer.length = 0;
  if (buffer.length === 0) return;
  const rows = buffer;
  buffer = [];
  try {
    if (SUPABASE_URL && SUPABASE_ANON_KEY && !directSupabaseUnavailable) {
      sendToSupabase(rows);
    } else {
      rows.forEach(sendToLegacyApi);
    }
  } catch {
    // tracking never blocks UX
  }
}

function hookUnloadFlush() {
  if (unloadFlushHooked || typeof window === "undefined") return;
  unloadFlushHooked = true;
  try {
    // モバイル (特に iOS Safari / LINE 内ブラウザ) では pagehide より
    // visibilitychange:hidden の方が確実に発火する。両方でフラッシュして取りこぼしを防ぐ。
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") flush();
    });
    window.addEventListener("pagehide", () => flush());
  } catch {
    // ignore
  }
}

export function track(
  eventName: string,
  params?: {
    inviteCode?: string | null;
    ownerToken?: string | null;
    metadata?: Record<string, unknown>;
  },
) {
  if (!canMeasure() || isPreviewMode()) return;

  const pathname = typeof window !== "undefined" ? window.location.pathname : "/";
  const locale = pathname.startsWith("/ko")
    ? "ko"
    : pathname.startsWith("/en")
      ? "en"
      : pathname.startsWith("/id")
        ? "id"
        : "ja";
  const localizedMetadata = {
    ...(params?.metadata ?? {}),
    locale,
  };

  // GA4 へ同じイベントを転送 (gtag.js が読めている本番のみ)。Supabase 集計と二重化するが、
  // GA 側でもコンバージョン計測できるようにする。gtag が無い環境 (dev/未設定) では無害にスキップ。
  // 本人用 URL の合言葉 (owner_token) は秘密の値なので、GA には送らない (2026-12-10)。
  // 項目としては渡さず、metadata に本人用 URL が入っているときは合言葉の部分を伏せる。
  // 自前の記録 (下の buffer) には今までどおり残す。
  try {
    const w = window as unknown as {
      gtag?: (command: string, name: string, params?: Record<string, unknown>) => void;
    };
    if (typeof w.gtag === "function") {
      const gaMetadata = Object.fromEntries(
        Object.entries(localizedMetadata).map(([key, value]) => [
          key,
          typeof value === "string" ? maskOwnerTokenInPath(value) : value,
        ]),
      );
      w.gtag("event", eventName, {
        invite_code: params?.inviteCode ?? undefined,
        ...gaMetadata,
      });
    }
  } catch {
    // GA 転送失敗は無視 (Supabase 側が主計測)
  }

  try {
    buffer.push({
      event_name: eventName,
      session_id: getSessionId(),
      invite_code: params?.inviteCode ?? null,
      owner_token: params?.ownerToken ?? null,
      locale,
      metadata: localizedMetadata,
    });
    hookUnloadFlush();
    if (buffer.length >= FLUSH_MAX) {
      flush();
    } else if (!flushTimer) {
      flushTimer = setTimeout(flush, FLUSH_DELAY_MS);
    }
  } catch {
    // tracking never blocks UX
  }
}

export function trackLineAliceEvent(
  eventName: LineAliceClientEventName,
  metadata: LineAliceTrackingMetadata,
  ownerToken?: string,
): void {
  track(eventName, { ownerToken, metadata });
}
