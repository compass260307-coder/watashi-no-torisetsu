// PR3: ページ内のロック要素を押したとき、最下部の課金案内カード
// (FullAccessPromoCard, id="fullaccess-promo") へスムーズスクロールし、
// 着地を分かりやすくするため 1 回だけパルス(ハイライト)を付ける。
//
// ページ遷移・URL 変更はしない。同一ページ内のスクロール移動のみ。
// パルスの見た目は globals.css の .paywall-pulse (prefers-reduced-motion で無効)。
//
// ブラウザ専用 (onClick 等のイベントハンドラから呼ぶ前提)。SSR 側で呼ばれても no-op。
//
// 課金ファネル計測 (2026-07-13): 呼び出し = 「課金カードへの誘導クリック」なので、
// ここで paywall_scroll_clicked を一元計測する (metadata.source = どのUIか)。
// 呼び出し元は source を必ず渡すこと (未指定は "unknown" で記録)。

import { canMeasure } from "@/lib/third-party-measurement";
import { track } from "@/lib/track";
import { trackingPageFromPathname } from "@/lib/tracking-page";
import {
  DIRECT_PAYWALL_SOURCE,
  normalizePaywallSource,
} from "@/lib/paywall-source";
import { accessPaywallVersionForLocale } from "@/lib/access-products";

const PAYWALL_ID = "fullaccess-promo";
const PULSE_CLASS = "paywall-pulse";
const PULSE_MS = 1300;
const LAST_SOURCE_KEY = "torisetsu_paywall_source_v1";
const LAST_SOURCE_TTL_MS = 30 * 60 * 1000;

// 「シーン別の注意点」(SceneCautionTeaser) のアンカー id。
export const SCENE_CAUTION_ID = "scene-caution";

type StoredPaywallSource = {
  source: string;
  page: string;
  at: number;
};

function currentPage(): string {
  return typeof window === "undefined" ? "" : window.location.pathname;
}

function currentOfferPaywallVersion(): string {
  const page = currentPage();
  if (page === "/ko" || page.startsWith("/ko/")) {
    return accessPaywallVersionForLocale("ko");
  }
  if (page === "/en" || page.startsWith("/en/")) {
    return accessPaywallVersionForLocale("en");
  }
  if (page === "/id" || page.startsWith("/id/")) {
    return accessPaywallVersionForLocale("id");
  }
  const supportsJapaneseOffer =
    page === "/me" ||
    page.startsWith("/me/") ||
    page === "/tako" ||
    page.startsWith("/tako/") ||
    page === "/aisho" ||
    page.startsWith("/aisho/") ||
    page === "/unmei" ||
    page.startsWith("/unmei/") ||
    page === "/hoshiyomi" ||
    page.startsWith("/hoshiyomi/");
  return supportsJapaneseOffer
    ? accessPaywallVersionForLocale("ja")
    : "legacy";
}

function currentProduct(): "full_access" | "premium_bundle" {
  const page = currentPage();
  return page === "/aisho" ||
    page.startsWith("/aisho/") ||
    page === "/unmei" ||
    page.startsWith("/unmei/") ||
    page === "/hoshiyomi" ||
    page.startsWith("/hoshiyomi/")
    ? "premium_bundle"
    : "full_access";
}

function rememberPaywallSource(source: string): void {
  if (typeof window === "undefined") return;
  const stored: StoredPaywallSource = {
    source: normalizePaywallSource(source),
    page: currentPage(),
    at: Date.now(),
  };
  try {
    sessionStorage.setItem(LAST_SOURCE_KEY, JSON.stringify(stored));
  } catch {
    // ストレージが使えなくてもクリック計測と購入処理は継続する。
  }
}

// 購入 CTA が押された時点の最終タッチ導線。別ページの古い値は混ぜず、
// ロックカードを経由せず課金カードを直接押した場合は専用 source に寄せる。
export function getLastPaywallSource(): string {
  if (typeof window === "undefined") return DIRECT_PAYWALL_SOURCE;
  try {
    const raw = sessionStorage.getItem(LAST_SOURCE_KEY);
    if (!raw) return DIRECT_PAYWALL_SOURCE;
    const parsed = JSON.parse(raw) as Partial<StoredPaywallSource>;
    if (
      typeof parsed.at !== "number" ||
      Date.now() - parsed.at > LAST_SOURCE_TTL_MS ||
      parsed.page !== currentPage()
    ) {
      return DIRECT_PAYWALL_SOURCE;
    }
    return normalizePaywallSource(parsed.source);
  } catch {
    return DIRECT_PAYWALL_SOURCE;
  }
}

// ロック要素の「今すぐアクセス」等を押したときの共通ハンドラ。
// PaywallModal がページにあればその場でモーダル表示し、無ければ最下部の常設カードへ
// スムーズスクロールする。計測と最終タッチ導線の記憶はどちらの挙動でも共通。
export const PAYWALL_OPEN_EVENT = "torisetsu:open-paywall";

export function scrollToPaywall(
  source: string = "unknown",
  targetId: string = PAYWALL_ID,
  // 鍵つきの友達タブから開くとき、その友達の呼び名（例「ゆかさん」）。宝箱の先頭の特典の説明に使う。
  // opening: ページ末尾に置いた宝箱を押したとき。演出を、宝箱が開くところから始める。
  // entry: 入口の名前を source とは別に残したいとき（ページ末尾の出し分けの計測用）。
  options: { friendName?: string; opening?: boolean; entry?: string } = {},
): void {
  if (typeof document === "undefined") return;
  const normalizedSource = normalizePaywallSource(source);
  if (canMeasure()) rememberPaywallSource(normalizedSource);
  track("paywall_scroll_clicked", {
    metadata: {
      source: normalizedSource,
      target: targetId,
      page: trackingPageFromPathname(window.location.pathname),
      product: currentProduct(),
      paywall_version: currentOfferPaywallVersion(),
      ...(options.entry ? { entry: options.entry } : {}),
    },
  });

  // モーダルを開く要求を発火。PaywallModal が拾った場合は preventDefault され、
  // dispatchEvent が false を返すためスクロールのフォールバックへ進まない。
  const openEvent = new CustomEvent(PAYWALL_OPEN_EVENT, {
    detail: {
      source: normalizedSource,
      ...(options.friendName ? { friendName: options.friendName } : {}),
      ...(options.opening ? { opening: true } : {}),
    },
    cancelable: true,
  });
  const notHandled = window.dispatchEvent(openEvent);
  if (!notHandled) return;

  // モーダルが設置されていないページだけ、常設カードへスクロールする。
  const el = document.getElementById(targetId);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  // 再トリガー時にアニメを確実に再生させるため一旦外してから付け直す。
  el.classList.remove(PULSE_CLASS);
  // reflow を挟んで add (連打でもパルスが復活する)
  void el.offsetWidth;
  el.classList.add(PULSE_CLASS);
  window.setTimeout(() => el.classList.remove(PULSE_CLASS), PULSE_MS);
}
