"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import Script from "next/script";
import { browserChoice, EN_MEASUREMENT_COOKIE, isEnglishPath } from "@/lib/third-party-measurement";

const changed = "wt-measurement-change";
function subscribe(update: () => void) {
  window.addEventListener(changed, update);
  window.addEventListener("focus", update);
  window.addEventListener("pageshow", update);
  const channel = typeof BroadcastChannel === "function" ? new BroadcastChannel(changed) : null;
  channel?.addEventListener("message", update);
  return () => {
    window.removeEventListener(changed, update);
    window.removeEventListener("focus", update);
    window.removeEventListener("pageshow", update);
    channel?.close();
  };
}

function useChoice() {
  return useSyncExternalStore(subscribe, browserChoice, () => null);
}

// Keep synchronous capture and the noscript iframe for the existing locales.
export function OtherLocales({ children }: { children: ReactNode }) {
  return isEnglishPath(usePathname()) ? null : children;
}

export function MeasurementGate({ init, children }: { init: string; children: ReactNode }) {
  const english = isEnglishPath(usePathname());
  const choice = useChoice();
  const enabled = !english || choice === "granted";
  const started = useRef(false);
  useEffect(() => {
    // Unmounting a tag cannot remove listeners installed by the vendor.
    if (started.current && !enabled) window.location.reload();
    if (enabled) started.current = true;
  }, [enabled]);
  if (!enabled) return null;
  return <>
    {english && <Script id="en-measurement-init" strategy="afterInteractive">{init}</Script>}
    {children}
  </>;
}

export function MeasurementPreferences({ banner = false }: { banner?: boolean }) {
  const path = usePathname();
  const choice = useChoice();
  const [error, setError] = useState(false);
  if (banner && (choice || path === "/en/privacy" || path.endsWith("/print"))) return null;

  function save(value: "granted" | "denied") {
    try {
      document.cookie = EN_MEASUREMENT_COOKIE + "=" + value +
        "; Max-Age=15552000; Path=/; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "");
    } catch { /* Check whether the browser accepted the choice below. */ }
    if (browserChoice() !== value) {
      setError(true);
      return;
    }
    setError(false);
    window.dispatchEvent(new Event(changed));
    if (typeof BroadcastChannel === "function") {
      const channel = new BroadcastChannel(changed);
      channel.postMessage(null);
      channel.close();
    }
  }

  return (
    <section id="measurement" aria-label="Analytics and ad measurement"
      className={banner
        ? "fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-[90] mx-auto max-h-[60dvh] max-w-lg overflow-auto rounded-2xl border border-[#dcdcf5] bg-white p-4 text-sm text-[#2e2e5c] shadow-lg print:hidden"
        : "scroll-mt-24 rounded-2xl bg-[#f5f5ff] p-4 text-sm text-[#2e2e5c]"}>
      {banner ? <>
        <strong>Analytics and ad measurement</strong>
        <p className="mt-1 leading-relaxed">With your permission, we use cookies to see how people use the English site and which ads lead to purchases. You can change your choice in the <Link className="underline" prefetch={false} target="_blank" rel="noopener" href="/en/privacy#measurement">Privacy Policy</Link>.</p>
      </> : <p role="status">{choice === "granted" ? "Analytics and ad measurement are on." : "Analytics and ad measurement are off."}</p>}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" aria-pressed={choice === "granted"} onClick={() => save("granted")}
          className="rounded-xl border border-current px-2 py-3 font-bold aria-pressed:bg-[#2e2e5c] aria-pressed:text-white">Allow analytics and ads</button>
        <button type="button" aria-pressed={choice === "denied"} onClick={() => save("denied")}
          className="rounded-xl border border-current px-2 py-3 font-bold aria-pressed:bg-[#2e2e5c] aria-pressed:text-white">Decline both</button>
      </div>
      {error && <p role="alert">Your browser couldn’t save this choice. Check your cookie settings.</p>}
    </section>
  );
}
