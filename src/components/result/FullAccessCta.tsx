"use client";

import { canMeasure } from "@/lib/third-party-measurement";
import { useUiText } from "@/i18n/ui/use-ui-copy";

// 日本版・韓国版の商品カードで共用する課金導線ボタン。
// クリックで /api/checkout/create-full-access-session を叩き、返ってきた Stripe Checkout
// URL へ遷移する。金額・price はサーバ側 (Price 固定) で決まり、ここからは一切渡さない。
//
// PR2 (サーバゲート) 時点の最小実装。見た目の作り込みは PR3。
// ローディング / エラー表示を持つ (CLAUDE.md: エラー・ローディング・空状態を用意)。
// 既に full の場合 (409 already_full) はページを再読込して本文表示へ戻す。

import type { AppResultLocale } from "@/i18n/result";
import {
  accessPaywallVersionForLocale,
  type AccessProduct,
  type PaywallPlacement,
  type ThreeCoursePaywallVersion,
} from "@/lib/access-products";
import { readAdAttribution } from "@/lib/ad-attribution";
import { createCheckoutAttemptId } from "@/lib/checkout-measurement";
import { normalizePaywallSource } from "@/lib/paywall-source";
import { redirectToFullAccessCheckout } from "@/lib/redirect-to-checkout";
import { getLastPaywallSource } from "@/lib/scroll-to-paywall";
import { track } from "@/lib/track";
import { trackingPageFromPathname } from "@/lib/tracking-page";
import { displayedFullAccessPrice, useFullAccessQuote, type FullAccessQuoteState } from "@/lib/use-full-access-quote";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";

const FullAccessCheckoutSheet = dynamic(() => import("@/components/checkout/FullAccessCheckoutSheet"), {
  ssr: false,
});

type SheetSession = {
  clientSecret: string;
  completeUrl: string;
  amount: number;
  emailKnown: boolean;
  opener: HTMLButtonElement | null;
  request: Record<string, unknown>;
};

function readCookie(name: string): string | null {
  const prefix = `${name}=`;
  const value = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix))
    ?.slice(prefix.length);
  if (!value) return null;
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function FullAccessCta({
  children = "全部入りを解放する",
  // ページの owner_token (= 解放対象の本人)。Cookie 不在のスマホでも課金できるよう
  // サーバに本人解決の手がかりとして渡す。省略時は Cookie(session) fallback。
  ownerToken,
  // 未ログイン(401)時の遷移先。匿名だと「解放する自分のトリセツ」がまだ無いので
  // 決済できない → まず診断へ funnel (診断→トリセツ作成→課金 の橋渡し)。
  // 例: Safari シークレット/SPでCookie不在 かつ URL に owner_token が無い (/aisho) ケース。
  // /me・/tako は owner_token を渡すのでここには来ない (常に Stripe へ到達)。
  unauthHref,
  locale = "ja",
  source,
  returnTo,
  salesChannel = "web",
  product = "full_access",
  paywallVersion,
  placement,
  compact = false,
  previewMode = false,
  accentColor,
  shadowColor,
  priceState,
  onCheckoutRedirect,
}: {
  children?: React.ReactNode;
  ownerToken?: string;
  /** 未ログイン時の遷移先。省略時は locale に対応する診断ページ。 */
  unauthHref?: string;
  locale?: AppResultLocale;
  /** この購入CTA専用の導線ID。未指定時は同一ページ内の最終タッチを使う。 */
  source?: string;
  /** 購入後の着地。診断・相性・運命の設計図の購入元へ戻す (既定は /me/[token])。 */
  returnTo?: "me" | "tako" | "aisho" | "unmei" | "hoshiyomi" | "tarot";
  /** 日本版の新規販売は full_access=完全版¥499。その他は過去購入・他言語との互換用。 */
  product?: AccessProduct;
  salesChannel?: "web" | "line";
  /** 商品比較テストの識別子。未指定は旧単一カード。 */
  paywallVersion?: ThreeCoursePaywallVersion;
  /** 同じカードの常設表示とモーダル表示を分ける。 */
  placement?: PaywallPlacement;
  /** 比較カード内では38px固定のコンパクトな高さにする。 */
  compact?: boolean;
  /** ローカルUI確認用。CTAを押しても計測・Checkoutを実行しない。 */
  previewMode?: boolean;
  /** 結果グループに合わせたCTA色（単色、またはグラデーション）。未指定時は従来のネイビー。 */
  accentColor?: string;
  /** CTA下辺の立体影。accentColor と組で指定する（accentColor をグラデーションにするときは必ず指定する）。 */
  shadowColor?: string;
  priceState?: FullAccessQuoteState;
  /** 決済画面へ移る直前に呼ぶ（買わずに戻ってきた人への出し直し用）。 */
  onCheckoutRedirect?: () => void;
}) {
  const uiText = useUiText(locale, "result.FullAccessCta");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewNotice, setPreviewNotice] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [sheet, setSheet] = useState<SheetSession | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const closeSheet = useCallback(() => setSheetOpen(false), []);
  const supportsSheet = locale === "ja" && product === "full_access" && salesChannel === "web";
  const needsQuote = product === "full_access" && !previewMode;
  const ownPriceState = useFullAccessQuote(needsQuote && !priceState, locale, ownerToken);
  const { quote, failed: priceFailed } = priceState ?? ownPriceState;
  const currentSheet = supportsSheet && sheet && sheet.request.owner_token === ownerToken &&
    sheet.request.return_to === returnTo && quote?.market === "ja" && sheet.amount === quote.amountMinor
    ? sheet : null;
  const resolvedPaywallVersion =
    paywallVersion ?? accessPaywallVersionForLocale(locale);
  const resolvedUnauthHref =
    unauthHref ??
    (locale === "ko"
      ? "/ko/diagnosis"
      : locale === "en"
        ? "/en/diagnosis"
        : locale === "id"
          ? "/id/diagnosis"
        : "/diagnosis");
  const themedButtonStyle: CSSProperties | undefined = accentColor
    ? {
        background: accentColor,
        boxShadow: `0 4px 0 ${shadowColor ?? accentColor}`,
      }
    : undefined;

  // 決済画面からブラウザの「戻る」で戻ると、ページが押した瞬間の状態のまま復元されることがある（bfcache）。
  // そのままだと「読み込み中」で押せないボタンが残るので、復元されたら押せる状態に戻す。
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setLoading(false);
        setSheetOpen(false);
        setSheet(null);
      }
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  async function handleClick() {
    if (loading) return;
    if (previewMode) {
      setPreviewNotice(true);
      return;
    }
    if (needsQuote && !quote) {
      if (priceFailed) window.location.reload();
      return;
    }
    if (currentSheet) {
      setSheetOpen(true);
      return;
    }
    setLoading(true);
    setError(null);
    const paywallSource = source
      ? normalizePaywallSource(source)
      : getLastPaywallSource();
    const allowed = canMeasure();
    const ttclid = allowed ? readAdAttribution().ttclid : null;
    const ttp = allowed ? readCookie("_ttp") : null;
    const checkoutAttemptId = createCheckoutAttemptId();
    // クライアント信号は配信欠損の監視用。正規の入口はAPIが記録する
    // checkout_requested、Stripe到達はcheckout_session_createdを使う。
    track("purchase_cta_clicked", {
      ownerToken: ownerToken ?? null,
      metadata: {
        page: trackingPageFromPathname(window.location.pathname),
        source: paywallSource,
        locale,
        product,
        paywall_version: resolvedPaywallVersion,
        placement: placement ?? "unknown",
        checkout_attempt_id: checkoutAttemptId,
      },
    });
    return requestCheckout({
      ...(ownerToken ? { owner_token: ownerToken } : {}),
      ...(returnTo ? { return_to: returnTo } : {}),
      // /aisho からの購入は閲覧中のペア (?a=&b=) ごと戻せるようサーバへ渡す
      // (サーバ側で実在タイプIDのみ success/cancel URL に反映する)。
      ...(returnTo === "aisho"
        ? (() => {
            const q = new URLSearchParams(window.location.search);
            const a = q.get("a");
            const b = q.get("b");
            return a && b ? { aisho_a: a, aisho_b: b } : {};
          })()
        : {}),
      paywall_source: paywallSource,
      checkout_attempt_id: checkoutAttemptId,
      locale,
      product,
      ...displayedFullAccessPrice(quote),
      ...(salesChannel === "line" ? { sales_channel: "line" } : {}),
      ...(ttclid ? { ttclid } : {}),
      ...(ttp ? { ttp } : {}),
      paywall_version: resolvedPaywallVersion,
      ...(placement ? { paywall_placement: placement } : {}),
      ...(supportsSheet ? { supports_sheet: true } : {}),
    });
  }

  async function requestCheckout(body: Record<string, unknown>) {
    try {
      const res = await fetch("/api/checkout/create-full-access-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      // 旧カードならクエリ付きでキャッシュを避けて現行カードへ復帰する。
      // 既に課金済みなら通常の再読込で本文表示へ戻す。
      if (res.status === 409) {
        const conflict = (await res.json().catch(() => null)) as {
          code?: unknown;
        } | null;
        if (conflict?.code === "stale_paywall") {
          const refreshUrl = new URL(window.location.href);
          refreshUrl.searchParams.set("paywall_refresh", String(Date.now()));
          window.location.replace(refreshUrl.toString());
          return;
        }
        window.location.reload();
        return;
      }
      // 未ログイン → 決済不能。各言語の診断へ funnel (診断→トリセツ作成→課金)。
      if (res.status === 401) {
        window.location.href = resolvedUnauthHref;
        return;
      }
      if (!res.ok) {
        setError(
          uiText("うまく開けませんでした。少し待ってからもう一度お試しください。"),
        );
        setLoading(false);
        return;
      }
      const data = await res.json();
      if (data.checkoutUi === "sheet" && data.clientSecret) {
        setSheet({
          clientSecret: data.clientSecret,
          completeUrl: data.completeUrl,
          amount: data.amount,
          emailKnown: data.emailKnown === true,
          opener: buttonRef.current,
          request: body,
        });
        setSheetOpen(true);
        setLoading(false);
        return;
      }
      if (typeof data.url === "string" && data.url.length > 0) {
        onCheckoutRedirect?.();
        redirectToFullAccessCheckout(data.url);
        return;
      }
      setError(
        uiText("うまく開けませんでした。少し待ってからもう一度お試しください。"),
      );
      setLoading(false);
    } catch {
      setError(
        uiText("通信に失敗しました。電波のいい場所でもう一度お試しください。"),
      );
      setLoading(false);
    }
  }

  return (
    <div className="w-full">
      <button
        ref={buttonRef}
        type="button"
        onClick={handleClick}
        disabled={loading || (needsQuote && !quote && !priceFailed)}
        style={themedButtonStyle}
        className={`flex w-full items-center justify-center rounded-full bg-[#2E2E5C] px-6 text-white shadow-[0_4px_0_#1b1b3e] transition-all hover:translate-y-0.5 hover:shadow-[0_2px_0_#1b1b3e] active:translate-y-1 active:shadow-[0_0_0_#1b1b3e] disabled:pointer-events-none disabled:opacity-60 ${
          compact
            ? "h-[38px] py-0 text-[14px] font-bold"
            : "py-3.5 text-base font-bold"
        }`}
      >
        {/* エラー後はリトライを明示 (ボタンは再度タップ可能=再試行できる) */}
        {loading
          ? uiText("ひらいています...")
          : error || (needsQuote && priceFailed)
            ? uiText("もう一度ためす →")
            : children}
      </button>
      {sheetOpen && currentSheet && (
        <FullAccessCheckoutSheet
          amount={currentSheet.amount}
          emailKnown={currentSheet.emailKnown}
          opener={currentSheet.opener}
          getSession={async () => ({ clientSecret: currentSheet.clientSecret })}
          onClose={closeSheet}
          onLeave={onCheckoutRedirect}
          onConfirmed={() => window.location.assign(currentSheet.completeUrl)}
          onFallback={() => {
            closeSheet();
            setSheet(null);
            setLoading(true);
            // Stripe のセッション作成条件が変わるため、別の試行として送る。
            void requestCheckout({ ...currentSheet.request, checkout_attempt_id: createCheckoutAttemptId(), sheet_fallback: true });
          }}
        />
      )}
      {error && (
        <p className="mt-3 text-center text-[13px] font-bold text-[#E5544B]">
          {error}
          <br />
          <span className="text-[#8A8AA3]">
            {uiText("上のボタンでもう一度お試しください。")}
          </span>
        </p>
      )}
      {previewNotice ? (
        <p
          role="status"
          className="mt-2 rounded-xl bg-[#F2F0FF] px-3 py-2 text-center text-[11px] font-bold leading-relaxed text-[#5B5BEF]"
        >
          ローカルプレビューのため、決済画面には進みません。
        </p>
      ) : null}
    </div>
  );
}
