"use client";

// 招待を送って戻ってきた人に、友達の回答が届いたらメールで知らせるための登録を勧める (日本語)。
//
// 背景 (2026-12-09): 友達の回答が届くと持ち主にメールで知らせる仕組みはあるが
//   (api/friend-answer/v2)、買う前の人はメールを登録する場所が無く、届いていなかった
//   (回答をもらった未購入者 3,921 人のうちメールあり 32 人)。
//   1人目の回答の後に友達診断ページを開かなかった人は売上がほぼ 0 だった。
//
// 出すタイミング: 送るボタンを押してページを離れ、戻ってきたとき
//   (lib/invite-send-measure.ts の watchInviteReturn が INVITE_RETURNED_EVENT を投げる)。
//   1端末で1回だけ。

import { useEffect, useId, useState } from "react";
import { INVITE_RETURNED_EVENT } from "@/lib/invite-send-measure";
import { phraseWrapJa } from "@/lib/ja-phrase";

const SHOWN_STORAGE_KEY = "torisetsu_invite_return_email_v1";

interface InviteReturnEmailPromptProps {
  ownerToken: string;
}

export function InviteReturnEmailPrompt({ ownerToken }: InviteReturnEmailPromptProps) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const titleId = useId();

  useEffect(() => {
    const onReturned = () => {
      try {
        if (localStorage.getItem(SHOWN_STORAGE_KEY)) return;
        localStorage.setItem(SHOWN_STORAGE_KEY, "1");
      } catch {
        // 保存できない端末でも出す (その場合は戻るたびに出うる)。
      }
      setOpen(true);
    };
    window.addEventListener(INVITE_RETURNED_EVENT, onReturned);
    // 開発中の見た目の確認用: ?previewInviteReturn=1 で開く (本番では動かない)。
    if (
      process.env.NODE_ENV === "development" &&
      new URLSearchParams(window.location.search).get("previewInviteReturn") === "1"
    ) {
      setOpen(true);
    }
    return () => window.removeEventListener(INVITE_RETURNED_EVENT, onReturned);
  }, []);

  useEffect(() => {
    if (!open) return;
    const body = document.body;
    const previousOverflow = body.style.overflow;
    body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!open) return null;
  void ownerToken;

  return (
    <div
      className="animate-modal-fade-in fixed inset-0 z-[130] flex items-center justify-center bg-[#2E2E5C]/40 px-3 py-2 backdrop-blur-[2px] md:px-6 md:py-8"
      onClick={() => setOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
        className="animate-bubble-pop relative w-full max-w-[480px] rounded-[24px] border border-[#DEDFEC] bg-white px-5 pb-6 pt-8 shadow-[0_24px_70px_rgba(34,34,70,0.28)] md:rounded-[28px] md:px-8 md:pb-8 md:pt-9"
      >
        <button
          type="button"
          aria-label="閉じる"
          onClick={() => setOpen(false)}
          className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-[#F4F4F9] text-[#9A9AB0] outline-none transition hover:bg-[#EBEBF3] hover:text-[#2E2E5C] focus-visible:ring-2 focus-visible:ring-[#5B5BEF]/45 md:right-4 md:top-4"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>

        <h2 id={titleId} className="pr-8 text-[19px] font-bold leading-snug text-[#2E2E5C] [word-break:keep-all] [overflow-wrap:anywhere] md:text-[21px]">
          {phraseWrapJa("友達の答えが届いたら、お知らせします", { clauseKeepMax: 8 })}
        </h2>
        <p className="mt-2 text-[15px] leading-relaxed text-[#5E5E7A] [word-break:keep-all] [overflow-wrap:anywhere]">
          {phraseWrapJa("友達があなたのことを答えたら、メールでお知らせします。")}
        </p>

        <form
          className="mt-5"
          onSubmit={(event) => {
            event.preventDefault();
          }}
        >
          <label htmlFor={`${titleId}-email`} className="sr-only">
            メールアドレス
          </label>
          <div className="relative">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#8A8AA3]"
            >
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="m3.5 6.5 8.5 6.5 8.5-6.5" />
            </svg>
            <input
              id={`${titleId}-email`}
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="off"
              spellCheck={false}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              enterKeyHint="send"
              maxLength={254}
              placeholder="email@example.com"
              className="w-full rounded-xl border border-[#2E2E5C]/25 bg-white py-3 pl-11 pr-4 text-[17px] font-bold text-[#2E2E5C] placeholder:font-normal placeholder:text-[#8A8AA3]/70 transition-colors focus:border-[#5B5BEF] focus:outline-none focus:ring-2 focus:ring-[#5B5BEF]"
            />
          </div>
          <button
            type="submit"
            className="mt-4 w-full rounded-full bg-[#5B5BEF] py-3.5 text-[17px] font-bold text-white shadow-[0_6px_16px_rgba(91,91,239,0.28)] transition hover:bg-[#4B4BDF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B5BEF]/45 focus-visible:ring-offset-2"
          >
            お知らせを受け取る
          </button>
        </form>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="mx-auto mt-3 block text-[14px] font-bold text-[#8A8AA3] underline-offset-4 hover:underline"
        >
          今はいい
        </button>
      </div>
    </div>
  );
}
