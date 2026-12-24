"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FullAccessCheckoutSheetPayment, SYSTEM_FONT, type CheckoutPaymentProps } from "./FullAccessCheckoutSheetPayment";

const PURCHASE_LABEL = "全ての機能をアンロック";

export default function FullAccessCheckoutSheet({
  amount,
  opener,
  onClose,
  ...payment
}: CheckoutPaymentProps & {
  opener: HTMLButtonElement | null;
  onClose: () => void;
}) {
  const price = `¥${amount.toLocaleString("ja-JP")}`;
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const layerRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => {
    if (!busyRef.current) onClose();
  }, [onClose]);

  function setConfirming(value: boolean) {
    busyRef.current = value;
    setBusy(value);
  }

  useEffect(() => {
    const layer = layerRef.current;
    const dialog = dialogRef.current;
    if (!layer || !dialog) return;

    // 背面だけを止め、Stripe が追加する認証画面には触れない。
    const background = Array.from(document.body.children).filter(
      (element): element is HTMLElement => element instanceof HTMLElement && element !== layer &&
        !element.inert && (element.matches('[role="dialog"], main') || !!element.querySelector("main")),
    );
    background.forEach((element) => { element.inert = true; });
    // 開いた直後にボタンへ枠を出さないよう、シート自体へ移す。
    dialog.focus({ preventScroll: true });

    // 宝箱の Escape より先に受け取る。
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
      } else if (event.key === "Tab" && !busyRef.current) {
        const elements = Array.from(dialog?.querySelectorAll<HTMLElement>(
          'a[href], button:enabled, input:enabled, iframe, [tabindex="0"]',
        ) ?? []).filter((element) => element.tabIndex >= 0 && element.getClientRects().length);
        if (!elements.length) return;
        event.stopPropagation();
        const first = elements[0];
        const last = elements[elements.length - 1];
        const outside = document.activeElement === dialog || !dialog?.contains(document.activeElement);
        const boundary = event.shiftKey ? first : last;

        if (outside || document.activeElement === boundary) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }
    }

    window.addEventListener("keydown", handleKey, true);
    return () => {
      window.removeEventListener("keydown", handleKey, true);
      background.forEach((element) => { element.inert = false; });
      const purchaseButton = opener ?? Array.from(document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'))
        .find((button) => button.textContent?.trim() === PURCHASE_LABEL);
      purchaseButton?.focus({ preventScroll: true });
    };
  }, [close, opener]);

  return createPortal(
    <div
      ref={layerRef}
      className="fixed inset-0 z-[2147483100] flex items-end justify-center"
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      onPointerUp={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
      onKeyUp={(event) => event.stopPropagation()}
    >
      <div aria-hidden="true" className="absolute inset-0 bg-[rgba(20,20,48,0.45)]" onClick={close} />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-sheet-title"
        tabIndex={-1}
        style={{ fontFamily: SYSTEM_FONT }}
        className="relative outline-none max-h-[88dvh] w-full max-w-[440px] overflow-y-auto overscroll-contain scroll-pt-[72px] scroll-pb-[140px] rounded-t-[28px] bg-[#F2F2F7] px-4 text-[#1D1D1F] motion-safe:transition-transform motion-safe:duration-[320ms] motion-safe:ease-out motion-safe:starting:translate-y-full"
      >
        {/* スクロールしても閉じるボタンが隠れないよう、見出しを上に固定する。 */}
        <header className="sticky top-0 z-20 -mx-4 flex items-center justify-between bg-[#F2F2F7] pt-3 pr-4 pb-1 pl-8">
          <h1 id="checkout-sheet-title" className="text-[20px] font-semibold">お支払い</h1>
          <button type="button" aria-label="閉じる" disabled={busy} onClick={close} className="-mr-[7px] grid size-11 place-items-center rounded-full outline-[#0071E3]">
            <span className="grid size-[30px] place-items-center rounded-full bg-[#E3E3E8] text-[#6E6E73]">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" className="size-4">
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </span>
          </button>
        </header>

        <section className="mt-1 rounded-[20px] bg-white px-4">
          <div className="flex items-center gap-3 py-4">
            <span className="grid size-[60px] shrink-0 place-items-center rounded-[14px] border border-[#E5E5EA] bg-white">
              <Image src="/icon-v2.png" alt="" width={44} height={44} unoptimized />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[16px] font-semibold">10個の特典すべて</p>
              <p className="mt-0.5 text-[13px] text-[#6E6E73]">ワタシのトリセツ</p>
            </div>
            <p className="shrink-0 text-[20px] font-semibold">{price}</p>
          </div>
          <p className="border-t border-[#E5E5EA] py-3 text-[13px] leading-relaxed text-[#6E6E73]">
            1回のお支払い（買い切り）・30日間の返金保証つき<br />
            自動更新・追加請求はありません。<br />
            お支払い後すぐに使えます。{" "}
            <a href="/legal/commerce" target="_blank" rel="noopener" className="underline">販売条件</a>
          </p>
        </section>

        <FullAccessCheckoutSheetPayment
          {...payment}
          amount={amount}
          busy={busy}
          setBusy={setConfirming}
          onClose={close}
        />
      </div>
    </div>,
    document.body,
  );
}
