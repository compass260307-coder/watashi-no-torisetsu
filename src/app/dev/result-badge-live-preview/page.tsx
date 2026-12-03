"use client";

// 「結果ページを開いている間に友達の新しい回答が届いたら、赤い印を付け直す」
// (result/TakoAnswerWatchOnResult.tsx、2026-12-03) のローカル確認用ページ。
// どのブラウザで開いても確かめられるよう、そのブラウザに「この結果ページの本人」の印を付けてから
// 結果ページへ移る (tako-attention-preview・unmei-attention-preview と同じ流儀で、本物の表示経路を通す)。
//
//   /dev/result-badge-live-preview?token=<owner_token>
//     → 回答が届いたあとの状態 (赤い「!」と吹き出し「友達の回答が届きました！」) で結果ページを開く
//   /dev/result-badge-live-preview?token=<owner_token>&state=clean
//     → 印のない状態で結果ページを開く (開いたまま回答を足すと、本物の流れで印が付く)
//   &hold=1 を付けると、吹き出しを出したままにする (開発中だけの ?bubbleHold=1)。

import { useEffect } from "react";
import { notFound } from "next/navigation";
import {
  TAKO_ATTENTION_NEW_ANSWER_KEY,
  TAKO_ATTENTION_PENDING_KEY,
  takoAttentionPaidGrantedKey,
} from "@/lib/tako-attention";

export default function ResultBadgeLivePreviewPage() {
  // UI確認専用。本番デプロイではページ自体を公開しない。
  if (process.env.NODE_ENV !== "development") notFound();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token")?.trim();
    if (!token) return;
    try {
      localStorage.setItem("torisetsu_owner_token", token);
      // 結果ページを開いたときの最初の赤い印 (TakoAttentionOnResult) は付与済みにして、
      // 「新しい回答で付け直した印」だけを見られるようにする。
      localStorage.setItem(takoAttentionPaidGrantedKey(token), "1");
      if (params.get("state") === "clean") {
        localStorage.removeItem(TAKO_ATTENTION_PENDING_KEY);
        localStorage.removeItem(TAKO_ATTENTION_NEW_ANSWER_KEY);
      } else {
        localStorage.setItem(TAKO_ATTENTION_PENDING_KEY, token);
        localStorage.setItem(TAKO_ATTENTION_NEW_ANSWER_KEY, token);
      }
    } catch {
      // localStorage 不可環境では印を出せない
    }
    const hold = params.get("hold") === "1" ? "?bubbleHold=1" : "";
    window.location.replace(`/me/${encodeURIComponent(token)}${hold}`);
  }, []);

  return (
    <main className="flex min-h-[calc(100dvh-56px)] items-center justify-center bg-[#F6F7FB] px-6 py-16 text-center">
      <div className="w-full max-w-[420px] rounded-3xl border border-[#E3E6F5] bg-white px-6 py-8 shadow-sm">
        <p className="text-[11px] font-black tracking-[0.14em] text-[#5B5BEF]">
          LOCAL PREVIEW
        </p>
        <h1 className="mt-2 text-[22px] font-black text-[#2A3A5C]">
          新しい回答のお知らせ
        </h1>
        <p className="mt-4 text-[13px] font-bold leading-[1.8] text-[#7A8498]">
          結果ページへ移動しています...
          <br />
          移動しないときは、URL に ?token= で結果ページの鍵を付けてください。
        </p>
      </div>
    </main>
  );
}
