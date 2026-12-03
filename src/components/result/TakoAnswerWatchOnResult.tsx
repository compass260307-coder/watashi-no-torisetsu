"use client";

// 自己診断の結果ページ (/me/[token]) を開いている間に友達の新しい回答が届いたら、
// 下部ナビ「友達診断」の赤い印と吹き出しを付け直す (2026-12-03)。
//
// 背景 (2026-12-03 の集計): 2人目の回答が届いたとき結果ページにいた人の一部は、
//   そのまま友達診断ページへ行かずに帰っていて、その人たちは完全版を買っていなかった。
//   友達診断ページを開いたままの人には TakoLiveAnswers (2026-12-02) が新しい回答を出すが、
//   結果ページには届いたことを知らせる手段がなかった。
//
// しくみ (TakoLiveAnswers と同じ問い合わせ /api/tako/friend-count、同じ間隔):
//   - 回答が1人以上ある人は、見えている間だけ件数を確かめる
//     (20秒後から、間隔を1.5倍ずつ広げて最大60秒、12回で止める)。
//   - 回答が0人の人は、最初は確かめない。ほかのアプリやタブから戻ってきたとき
//     (招待を送って LINE から戻ったときなど) から確かめ始める。問い合わせを増やしすぎないため。
//   - 回答が1人以上ある人も、戻ってきたとき・戻るボタンでページが復元されたときは、
//     すぐ確かめて見張りを最初からやり直す。
//   - 増えていたら、赤い印の未確認 (TAKO_ATTENTION_PENDING_KEY) と「新しい回答」の印
//     (TAKO_ATTENTION_NEW_ANSWER_KEY) を付け、下部ナビに再評価と吹き出しの出し直しを知らせる。
//     見た目は既存の赤い印と吹き出しだけ (新しい部品は足さない)。ページの描き直しはしない。
//   - 宝箱や招待カードなどのダイアログが開いている間は待ち、閉じてから知らせる。
//   - 課金後は動かさない (課金後は友達診断の赤い印を出さない。2026-11-19 指示)。

import { useEffect, useRef } from "react";
import {
  TAKO_ATTENTION_GRANTED_EVENT,
  TAKO_ATTENTION_NEW_ANSWER_KEY,
  TAKO_ATTENTION_PENDING_KEY,
  TAKO_BUBBLE_REPLAY_EVENT,
} from "@/lib/tako-attention";
import { isTerminalPollResponse, startVisiblePolling } from "@/lib/visible-polling";

const FIRST_DELAY_MS = 20_000;
const FIRST_INTERVAL_MS = 20_000;
const BACKOFF = 1.5;
const MAX_INTERVAL_MS = 60_000;
const MAX_CHECKS = 12;
const DIALOG_RETRY_MS = 5_000;
const ERROR_RETRY_MS = 60_000;
const RETURN_MIN_HIDDEN_MS = 5_000;

function dialogOpen(): boolean {
  return document.querySelector('[aria-modal="true"]') !== null;
}

function markNewAnswer(ownerToken: string) {
  try {
    localStorage.setItem(TAKO_ATTENTION_PENDING_KEY, ownerToken);
    localStorage.setItem(TAKO_ATTENTION_NEW_ANSWER_KEY, ownerToken);
  } catch {
    // localStorage が使えない環境では赤い印を出せない (実害なし)。
    return;
  }
  // 下部ナビはページ遷移でしか読み直さないため、同じページのまま読み直させる。
  window.dispatchEvent(new Event(TAKO_ATTENTION_GRANTED_EVENT));
  // 吹き出しを作り直して、出る → 吸い込まれる をもう一度見せる。
  window.dispatchEvent(new Event(TAKO_BUBBLE_REPLAY_EVENT));
}

export function TakoAnswerWatchOnResult({
  ownerToken,
  initialCount,
  enabled = true,
}: {
  ownerToken: string;
  initialCount: number;
  enabled?: boolean;
}) {
  const known = useRef(initialCount);

  useEffect(() => {
    known.current = Math.max(known.current, initialCount);
  }, [initialCount]);

  useEffect(() => {
    if (!enabled || !ownerToken) return;
    let stopPolling: (() => void) | null = null;
    let hiddenAt: number | null = null;

    const check = async (signal: AbortSignal): Promise<number | "terminal" | null> => {
      try {
        const response = await fetch(
          `/api/tako/friend-count?owner_token=${encodeURIComponent(ownerToken)}&known=${known.current}&surface=me`,
          { cache: "no-store", signal },
        );
        if (isTerminalPollResponse(response)) return "terminal";
        if (!response.ok) return null;
        const body: unknown = await response.json();
        const count = (body as { count?: unknown })?.count;
        return typeof count === "number" && Number.isInteger(count) && count >= 0 ? count : null;
      } catch {
        return null;
      }
    };

    const start = (initialDelay: number) => {
      stopPolling?.();
      let checks = 0;
      let interval = FIRST_INTERVAL_MS;
      stopPolling = startVisiblePolling(async (signal) => {
        checks += 1;
        const count = await check(signal);
        if (signal.aborted || count === "terminal") return false;
        if (count === null) return checks >= MAX_CHECKS ? false : ERROR_RETRY_MS;
        if (count > known.current) {
          if (dialogOpen()) return DIALOG_RETRY_MS;
          known.current = count;
          markNewAnswer(ownerToken);
        }
        if (checks >= MAX_CHECKS) return false;
        const next = interval;
        interval = Math.min(interval * BACKOFF, MAX_INTERVAL_MS);
        return next;
      }, initialDelay);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        hiddenAt = Date.now();
        return;
      }
      if (hiddenAt !== null && Date.now() - hiddenAt >= RETURN_MIN_HIDDEN_MS) start(0);
      hiddenAt = null;
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) start(0);
    };

    // 回答が0人のうちは、ほかのアプリから戻ってくるまで確かめない。
    if (known.current > 0) start(FIRST_DELAY_MS);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      stopPolling?.();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [enabled, ownerToken]);

  return null;
}
