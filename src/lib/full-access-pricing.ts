import {
  EN_FULL_ACCESS_LIST_PRICE_USD_CENTS,
  EN_FULL_ACCESS_PRICE_USD_CENTS,
  formatIdrMinor,
  FULL_ACCESS_LIST_PRICE_JPY,
  FULL_ACCESS_LIST_PRICE_KRW,
  FULL_ACCESS_PRICE_JPY,
  FULL_ACCESS_PRICE_KRW,
  FULL_ACCESS_COUPON_TEST_LIST_PRICE_JPY,
  FULL_ACCESS_TEST_LIST_PRICE_JPY,
  FULL_ACCESS_TEST_299_LIST_PRICE_JPY,
  FULL_ACCESS_TEST_299_PRICE_JPY,
  FULL_ACCESS_TEST_980_LIST_PRICE_JPY,
  FULL_ACCESS_TEST_980_PRICE_JPY,
  FULL_ACCESS_TEST_PRICE_JPY,
  ID_FULL_ACCESS_LIST_PRICE_IDR_MINOR,
  ID_FULL_ACCESS_PRICE_IDR_MINOR,
  SELF_REPORT_PRICE_KRW,
} from "./access-products";

// The keys identify the existing Stripe offers. UI language is independent.
export const FULL_ACCESS_PRICING = {
  ja: {
    currency: "jpy",
    saleAmount: FULL_ACCESS_PRICE_JPY,
    listAmount: FULL_ACCESS_LIST_PRICE_JPY,
    discountAmount: FULL_ACCESS_LIST_PRICE_JPY - FULL_ACCESS_PRICE_JPY,
  },
  ko: {
    currency: "krw",
    saleAmount: FULL_ACCESS_PRICE_KRW,
    listAmount: FULL_ACCESS_LIST_PRICE_KRW,
    discountAmount: FULL_ACCESS_LIST_PRICE_KRW - FULL_ACCESS_PRICE_KRW,
  },
  en: {
    currency: "usd",
    saleAmount: EN_FULL_ACCESS_PRICE_USD_CENTS,
    listAmount: EN_FULL_ACCESS_LIST_PRICE_USD_CENTS,
    discountAmount: EN_FULL_ACCESS_LIST_PRICE_USD_CENTS - EN_FULL_ACCESS_PRICE_USD_CENTS,
  },
  id: {
    currency: "idr",
    saleAmount: ID_FULL_ACCESS_PRICE_IDR_MINOR,
    listAmount: ID_FULL_ACCESS_LIST_PRICE_IDR_MINOR,
    discountAmount: ID_FULL_ACCESS_LIST_PRICE_IDR_MINOR - ID_FULL_ACCESS_PRICE_IDR_MINOR,
  },
} as const;

export const FULL_ACCESS_REGION_OFFER_VERSION = "web_full_access_ip_market_v1";

export type FullAccessMarket = keyof typeof FULL_ACCESS_PRICING;
// jaArm は日本円のときだけ付く。請求額が同じで見せ方（通常価格とクーポンの額）だけが違う群を、画面側で見分けるために使う。
export type FullAccessQuote = { market: FullAccessMarket; amountMinor: number; jaArm?: JaFullAccessPriceArm };

export function fullAccessMarketForCountry(country: string | null): FullAccessMarket {
  switch (country) {
    case "JP": return "ja";
    case "KR": return "ko";
    case "ID": return "id";
    default: return "en";
  }
}

// 日本円の完全版の価格テスト（FULL_ACCESS_PRICE_TEST_VERSION）。control は従来の¥499、test は¥699。
// テストの打ち切り（2026-11-25夜）からは、全員に test と同じ¥699を出す。
// test980 は次の価格テスト（FULL_ACCESS_PRICE_TEST_980_VERSION）で¥980を見る群。
// test299 は3つの額のテスト（FULL_ACCESS_PRICE_TEST_ABC_VERSION）で¥299を見る群。
// test1000 はクーポンの額のテスト（FULL_ACCESS_COUPON_TEST_VERSION）で、請求額は test と同じ¥699のまま、
// 通常価格¥1,699 − ¥1,000クーポンを見る群。
export const JA_FULL_ACCESS_PRICE_ARMS = ["control", "test", "test980", "test299", "test1000"] as const;
export type JaFullAccessPriceArm = (typeof JA_FULL_ACCESS_PRICE_ARMS)[number];

export function isJaFullAccessPriceArm(value: unknown): value is JaFullAccessPriceArm {
  return typeof value === "string" && (JA_FULL_ACCESS_PRICE_ARMS as readonly string[]).includes(value);
}

export type JaFullAccessOffer = {
  arm: JaFullAccessPriceArm;
  saleAmount: number;
  listAmount: number;
  couponAmount: number;
};

const JA_FULL_ACCESS_OFFERS: Record<JaFullAccessPriceArm, JaFullAccessOffer> = {
  control: {
    arm: "control",
    saleAmount: FULL_ACCESS_PRICE_JPY,
    listAmount: FULL_ACCESS_LIST_PRICE_JPY,
    couponAmount: FULL_ACCESS_LIST_PRICE_JPY - FULL_ACCESS_PRICE_JPY,
  },
  test: {
    arm: "test",
    saleAmount: FULL_ACCESS_TEST_PRICE_JPY,
    listAmount: FULL_ACCESS_TEST_LIST_PRICE_JPY,
    couponAmount: FULL_ACCESS_TEST_LIST_PRICE_JPY - FULL_ACCESS_TEST_PRICE_JPY,
  },
  test980: {
    arm: "test980",
    saleAmount: FULL_ACCESS_TEST_980_PRICE_JPY,
    listAmount: FULL_ACCESS_TEST_980_LIST_PRICE_JPY,
    couponAmount: FULL_ACCESS_TEST_980_LIST_PRICE_JPY - FULL_ACCESS_TEST_980_PRICE_JPY,
  },
  test299: {
    arm: "test299",
    saleAmount: FULL_ACCESS_TEST_299_PRICE_JPY,
    listAmount: FULL_ACCESS_TEST_299_LIST_PRICE_JPY,
    couponAmount: FULL_ACCESS_TEST_299_LIST_PRICE_JPY - FULL_ACCESS_TEST_299_PRICE_JPY,
  },
  test1000: {
    arm: "test1000",
    saleAmount: FULL_ACCESS_TEST_PRICE_JPY,
    listAmount: FULL_ACCESS_COUPON_TEST_LIST_PRICE_JPY,
    couponAmount: FULL_ACCESS_COUPON_TEST_LIST_PRICE_JPY - FULL_ACCESS_TEST_PRICE_JPY,
  },
};

export function jaFullAccessOfferForArm(arm: JaFullAccessPriceArm): JaFullAccessOffer {
  return JA_FULL_ACCESS_OFFERS[arm];
}

/**
 * 見積もり（日本円）の請求額から、画面に出す通常価格・クーポン額を引く。
 * 日本円の完全版として売っている額（¥499 / ¥699 / テストの¥980・¥299）でなければ null。
 * 見積もりに群が付いていて請求額と合っていれば、その群の見せ方を使う（¥699は見せ方が2通りあるため）。
 * 群が付いていない見積もりは、額から引く（¥699なら従来の ¥1,499 − ¥800）。
 */
export function jaFullAccessOfferForQuote(
  quote: FullAccessQuote | null | undefined,
): JaFullAccessOffer | null {
  if (!quote || quote.market !== "ja") return null;
  const byArm = quote.jaArm ? JA_FULL_ACCESS_OFFERS[quote.jaArm] : null;
  if (byArm && byArm.saleAmount === quote.amountMinor) return byArm;
  return Object.values(JA_FULL_ACCESS_OFFERS).find((offer) => offer.saleAmount === quote.amountMinor) ?? null;
}

export function fullAccessQuoteForMarket(
  market: FullAccessMarket,
  koreanSelfReport: boolean,
  jaPriceArm: JaFullAccessPriceArm = "control",
): FullAccessQuote {
  const amountMinor = market === "ko" && koreanSelfReport
    ? FULL_ACCESS_PRICE_KRW - SELF_REPORT_PRICE_KRW
    : market === "ja"
      ? JA_FULL_ACCESS_OFFERS[jaPriceArm].saleAmount
      : FULL_ACCESS_PRICING[market].saleAmount;
  return market === "ja" ? { market, amountMinor, jaArm: jaPriceArm } : { market, amountMinor };
}

export function isFullAccessMarket(value: unknown): value is FullAccessMarket {
  return typeof value === "string" && Object.hasOwn(FULL_ACCESS_PRICING, value);
}

export function formatFullAccessAmount(market: FullAccessMarket, amountMinor: number): string {
  switch (market) {
    case "ja": return `¥${amountMinor.toLocaleString("ja-JP")}`;
    case "ko": return `₩${amountMinor.toLocaleString("ko-KR")}`;
    case "id": return formatIdrMinor(amountMinor);
    case "en": return `US$${(amountMinor / 100).toFixed(2)}`;
  }
}
