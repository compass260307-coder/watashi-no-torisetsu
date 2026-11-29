"use client";

// ログアウトの確認モーダル (ヘッダーの「ログアウト」から開く)。
// アクセシビリティスタイルのモーダルと同じ dialog 要素の作りにそろえ、背景の inert 化・
// Escape・フォーカスの戻しはブラウザ標準に任せる。
// 開いている間だけマウントされる前提 (TopHeader 側で出し分ける)。
//
// ログアウトは 2 段階:
//   1. /api/auth/logout でこの端末の session Cookie を消す (ほかの端末のログインは残る)
//   2. resetLocalData でこの端末の診断データを消してトップへ戻る
//      (次にこの端末を使う人に、前の人の結果や招待リンクを見せないため)
// 1 が失敗したら 2 へ進まない (端末のデータだけ消えて、ログインは残る状態を作らない)。

import type { HeaderContent } from "@/i18n/ui/types";
import { resetLocalData } from "@/lib/reset-data";
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";

const NAVY = "#2E2E5C";

export function LogoutDialog({
  copy,
  homePath,
  onClose,
  style,
}: {
  copy: HeaderContent["logout"];
  homePath: string;
  onClose: () => void;
  style?: CSSProperties;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (!dialog.open) dialog.showModal();
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  // 閉じるときは dialog.close() を通す (ブラウザが開く前のボタンへフォーカスを戻す)。
  const close = () => {
    if (!busy) dialogRef.current?.close();
  };

  const signOut = async () => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
        cache: "no-store",
      });
      if (!response.ok) throw new Error("sign-out failed");
      // 診断データを消してトップへ (ここでページごと読み込み直す)。
      resetLocalData(homePath);
    } catch {
      setBusy(false);
      setFailed(true);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => {
        if (busy) event.preventDefault();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      className="m-auto max-h-[calc(100dvh-32px)] w-[min(520px,calc(100vw-32px))] overflow-hidden rounded-xl bg-transparent p-0 text-left shadow-[0_24px_80px_rgba(20,30,50,0.3)] backdrop:bg-[#273247]/45 backdrop:backdrop-blur-[1px]"
      style={style}
    >
      <div className="max-h-[calc(100dvh-32px)] overflow-y-auto rounded-xl bg-white px-5 pb-6 pt-5 sm:px-8 sm:pb-8 sm:pt-7">
        <div className="flex items-start justify-between gap-4">
          <h2
            id={titleId}
            className="pt-1 text-[22px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[26px]"
            style={{ color: NAVY }}
          >
            {copy.title}
          </h2>
          <button
            type="button"
            aria-label={copy.ariaClose}
            onClick={close}
            disabled={busy}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#D9DCE4] text-[#7D8493] transition-colors hover:border-[#BFC3CE] hover:bg-[#F4F5F7] hover:text-[#34394A] disabled:opacity-50"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <g stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="6" y1="6" x2="18" y2="18" />
                <line x1="18" y1="6" x2="6" y2="18" />
              </g>
            </svg>
          </button>
        </div>
        <p className="mt-3 text-[14px] leading-[1.8] text-[#34394A] sm:text-[15px]">
          {copy.lead}
        </p>

        {failed ? (
          <p role="alert" className="mt-3 text-[13px] font-bold leading-relaxed text-[#B4415C]">
            {copy.failed}
          </p>
        ) : null}

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={signOut}
            disabled={busy}
            aria-busy={busy}
            className="flex-1 rounded-full py-3 text-[15px] font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
            style={{ backgroundColor: NAVY }}
          >
            {copy.run}
          </button>
          <button
            type="button"
            onClick={close}
            disabled={busy}
            className="flex-1 rounded-full border border-[#D9DCE4] bg-white py-3 text-[15px] font-bold transition-colors hover:bg-[#F7F7F9] disabled:opacity-60"
            style={{ color: NAVY }}
          >
            {copy.cancel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
