"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { CheckoutElementsProvider, ExpressCheckoutElement, PaymentElement, useCheckoutElements } from "@stripe/react-stripe-js/checkout";
import type {
  Appearance,
  StripeCheckoutExpressCheckoutElementOptions,
  StripeCheckoutPaymentElementOptions,
  StripeExpressCheckoutElementConfirmEvent,
} from "@stripe/stripe-js";

export const SYSTEM_FONT = '-apple-system, BlinkMacSystemFont, "Hiragino Sans", "Noto Sans JP", sans-serif';
export const BUTTON_STYLE = "h-[52px] w-full rounded-[14px] bg-[#0071E3] text-[17px] font-semibold text-white active:bg-[#0062C4] disabled:opacity-50";
const LOAD_ERROR = "お支払い画面を読み込めませんでした。閉じてもう一度お試しください。";
const STATUS_ERROR = "お支払い状況を確認できませんでした。";
const CARD_STYLE = "mt-3 min-h-[108px] rounded-[20px] bg-white px-4";

const appearance: Appearance = {
  theme: "stripe",
  variables: {
    colorPrimary: "#0071E3",
    colorText: "#1D1D1F",
    colorTextSecondary: "#6E6E73",
    colorBackground: "#FFFFFF",
    colorDanger: "#D70015",
    borderRadius: "10px",
    fontSizeBase: "16px",
    fontFamily: SYSTEM_FONT,
  },
  rules: {
    ".AccordionItem": { border: "none", borderTop: "1px solid #E5E5EA", borderRadius: "0", boxShadow: "none", color: "#1D1D1F", fontWeight: "400", paddingLeft: "0", paddingRight: "0" },
    ".AccordionItem--selected": { boxShadow: "none", color: "#1D1D1F", fontWeight: "600" },
    // PayPay の案内を囲む枠をなくし、白いカードの中に二重の箱を作らない。
    ".Block": { border: "none", boxShadow: "none", padding: "0" },
    // PayPay の案内文は Stripe 側で固定されているので、文字だけ小さくする。
    ".RedirectText": { fontSize: "13px", lineHeight: "1.4", color: "#6E6E73" },
  },
};

const paymentOptions: StripeCheckoutPaymentElementOptions = {
  layout: { type: "accordion", radios: "always", spacedAccordionItems: false, defaultCollapsed: true },
  paymentMethodOrder: ["paypay", "card"],
  // Apple Pay と Google Pay は上の専用ボタンで出すので、一覧には重ねて出さない。
  wallets: { applePay: "never", googlePay: "never", link: "never" },
};

const walletOptions: StripeCheckoutExpressCheckoutElementOptions = {
  buttonHeight: 52,
  buttonTheme: { applePay: "black", googlePay: "black" },
  buttonType: { applePay: "plain", googlePay: "plain" },
  // overflow: "never" は maxRows: 0（制限なし）と組にしないと、合図もエラーも出ずに止まる。
  layout: { maxColumns: 1, maxRows: 0, overflow: "never" },
  paymentMethodOrder: ["apple_pay", "google_pay"],
  paymentMethods: { applePay: "auto", googlePay: "auto", link: "never", paypal: "never", amazonPay: "never", klarna: "never" },
};

export type CheckoutPaymentProps = {
  getSession: () => Promise<{ clientSecret: string }>;
  amount: number;
  onConfirmed: (sessionId: string) => void | Promise<void>;
  onFallback?: () => void;
  onLeave?: () => void;
  /** 購入者のメールが決済に登録済みなら、メール欄を出さない。 */
  emailKnown?: boolean;
};

async function startSession(getSession: CheckoutPaymentProps["getSession"]) {
  const data = await getSession();
  const { getStripeClient } = await import("@/lib/stripe-client");
  const stripe = await getStripeClient();
  if (!stripe) throw new Error(LOAD_ERROR);
  return { stripe, ...data };
}

type PaymentProps = CheckoutPaymentProps & {
  busy: boolean;
  setBusy: (value: boolean) => void;
  onClose: () => void;
};

function Alert({ message }: { message?: string }) {
  if (!message) return null;
  return <p role="alert" className="mb-3 text-[14px] text-[#D70015]">{message}</p>;
}

// 中身が長くても支払いボタンが隠れないよう、シートの下に固定する。
function PayFooter({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 bg-[#F2F2F7] px-4 pt-3 pb-[calc(16px+env(safe-area-inset-bottom))]">
      {children}
      <p className="mt-3 flex items-center justify-center gap-1.5 text-[12px] text-[#6E6E73]">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-3.5 shrink-0">
          <rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>
        決済はStripeの安全なシステムで処理されます
      </p>
    </div>
  );
}

export function FullAccessCheckoutSheetPayment(props: PaymentProps) {
  const { getSession, onFallback } = props;
  const fallingBack = useRef(false);
  const price = `¥${props.amount.toLocaleString("ja-JP")}`;
  const request = useRef<ReturnType<typeof startSession> | null>(null);
  const [session, setSession] = useState<Awaited<ReturnType<typeof startSession>> | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    // Strict Mode の再実行でも、開くたびに 1 件だけ作る。
    let active = true;
    request.current ??= startSession(getSession);
    request.current.then(
      (value) => { if (active) setSession(value); },
      (reason) => {
        if (!active || fallingBack.current) return;
        if (onFallback) {
          fallingBack.current = true;
          onFallback();
        } else {
          setError(reason instanceof Error ? reason.message : LOAD_ERROR);
        }
      },
    );
    return () => { active = false; };
  }, [getSession, onFallback]);

  if (!session) {
    return (
      <>
        <section className={`${CARD_STYLE} grid place-items-center text-[14px] text-[#6E6E73]`} role="status">
          {!error && "読み込んでいます..."}
        </section>
        <PayFooter>
          <Alert message={error} />
          <button type="button" disabled className={BUTTON_STYLE}>{price}を支払う</button>
        </PayFooter>
      </>
    );
  }

  return (
    <CheckoutElementsProvider
      stripe={session.stripe}
      options={{ clientSecret: session.clientSecret, elementsOptions: { appearance } }}
    >
      <PaymentForm
        {...props}
        price={price}
        onFallback={onFallback && (() => {
          if (fallingBack.current) return;
          fallingBack.current = true;
          onFallback();
        })}
      />
    </CheckoutElementsProvider>
  );
}

function PaymentForm({
  busy, setBusy, onConfirmed, onFallback, onLeave, emailKnown, onClose, price,
}: PaymentProps & { price: string }) {
  const state = useCheckoutElements();
  const methodsRef = useRef<HTMLElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);
  const [ready, setReady] = useState(false);
  // 最初は何も選ばず、本人が選ぶまで支払いボタンを押せないようにする。
  const [method, setMethod] = useState("");
  const [wallet, setWallet] = useState(false);
  const [error, setError] = useState("");
  const [pendingId, setPendingId] = useState("");

  // 期限切れなどで決済を読み込めないときは、Stripe の決済画面へ切り替える。
  useEffect(() => {
    if (state.type === "error") onFallback?.();
  }, [state.type, onFallback]);

  // カード欄の iframe が伸びた後も、固定見出しのすぐ下に支払い方法を合わせる。
  useEffect(() => {
    if (method !== "card") return;
    const align = () => methodsRef.current?.scrollIntoView({ block: "start", behavior: "instant" });
    align();
    const timers = [150, 450, 900].map((delay) => window.setTimeout(align, delay));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [method]);

  // 入力し直したら前のエラーを消す。支払い状況の確認待ちの案内は残す。
  function clearError() {
    if (!pendingId) setError("");
  }

  async function submit(walletEvent?: StripeExpressCheckoutElementConfirmEvent) {
    if (submitting.current || state.type !== "success") return;
    const input = emailRef.current;
    const email = input?.value.trim();
    if (!walletEvent && !pendingId && !emailKnown && (!email || !input?.validity.valid)) {
      setError("メールアドレスを確認してください");
      input?.focus();
      return;
    }

    submitting.current = true;
    setBusy(true);
    setError("");
    let leaving = false;
    try {
      let id = pendingId;
      if (!id) {
        if (!walletEvent && method === "paypay") onLeave?.();
        const result = await state.checkout.confirm(walletEvent
          ? { expressCheckoutConfirmEvent: walletEvent, redirect: "if_required" }
          : { ...(emailKnown ? {} : { email }), redirect: "if_required" });
        if (result.type === "error") {
          walletEvent?.paymentFailed({ reason: "fail" });
          setError(result.error.message);
          return;
        }
        id = result.session.id;
        // 照会だけ失敗した場合、再度決済しない。
        setPendingId(id);
      }
      await onConfirmed(id);
      leaving = true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : STATUS_ERROR);
    } finally {
      if (!leaving) {
        submitting.current = false;
        setBusy(false);
      }
    }
  }

  return (
    <>
      {/* 使えると分かるまでは、幅を保ったまま隠して場所を取らない。 */}
      <div className={wallet && !pendingId ? "mt-3" : "invisible absolute inset-x-4"} inert={busy || !wallet || !!pendingId}>
        <ExpressCheckoutElement
          options={walletOptions}
          onReady={({ availablePaymentMethods: methods }) => {
            if (methods?.applePay || methods?.googlePay) setWallet(true);
          }}
          onAvailablePaymentMethodsChange={({ paymentMethods: methods }) => {
            setWallet(!!(methods?.applePay?.available || methods?.googlePay?.available));
          }}
          // ボタンだけ読み込めないときは隠し、下の支払い方法で続けられるようにする。
          onLoadError={() => setWallet(false)}
          onConfirm={(event) => void submit(event)}
        />
        <p className="mt-3 text-center text-[13px] text-[#6E6E73]">または</p>
      </div>
      <section ref={methodsRef} aria-label="支払い方法" className={`${CARD_STYLE} overflow-hidden`}>
        {/* 一覧の先頭に残る区切り線をカードの外へ逃がす。 */}
        <div className="-mt-[6px]">
          <PaymentElement
            options={paymentOptions}
            onChange={(event) => {
              setMethod(event.collapsed ? "" : event.value.type);
              if (!event.collapsed) clearError();
            }}
            onReady={() => setReady(true)}
            onEscape={onClose}
            onLoadError={({ error }) => {
              if (onFallback) onFallback();
              else setError(error.message || LOAD_ERROR);
            }}
          />
        </div>
      </section>
      <PayFooter>
        {/* メール欄は支払い方法を選んだあとに出す。必ず見えるように支払いボタンのすぐ上に置く。 */}
        {method && !emailKnown && (
          <div className="mb-3 rounded-[14px] bg-white px-4">
            <label className="flex h-12 items-center gap-4 text-[16px]">
              <span className="shrink-0">メール</span>
              <input
                ref={emailRef}
                type="email"
                required
                autoComplete="email"
                inputMode="email"
                placeholder="name@example.com"
                disabled={busy || !!pendingId}
                onChange={clearError}
                className="h-full min-w-0 flex-1 text-[16px] caret-[#0071E3] outline-none placeholder:text-[#6E6E73]"
              />
            </label>
          </div>
        )}
        <Alert message={state.type === "error" ? state.error.message : error} />
        <button
          type="button"
          onClick={() => void submit()}
          disabled={busy || !ready || state.type !== "success" || (!method && !pendingId)}
          className={BUTTON_STYLE}
        >
          {busy ? "処理しています..." : pendingId ? "お支払い状況を確認する" : !method ? "支払い方法を選んでください" : method === "paypay" ? "PayPayで支払う" : `${price}を支払う`}
        </button>
      </PayFooter>
    </>
  );
}
