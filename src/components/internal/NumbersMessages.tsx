"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { NUMBERS_MAIN, NUMBERS_THEMES, NumbersHeader, OUTLINE_BUTTON } from "./numbers-ui";
import { useNumbersTheme } from "./use-numbers-theme";

const postedAt = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  dateStyle: "medium",
  timeStyle: "short",
});

export function NumbersMessages({
  rows,
  page,
  hasNext,
  preview = false,
}: {
  rows: { created_at: string; owner_message: string }[] | null;
  page: number;
  hasNext: boolean;
  preview?: boolean;
}) {
  const { theme, toggleTheme } = useNumbersTheme();
  const router = useRouter();
  const [busy, startTransition] = useTransition();

  return (
    <main data-theme={theme} style={NUMBERS_THEMES[theme]} className={NUMBERS_MAIN}>
      <NumbersHeader
        current="messages"
        preview={preview}
        theme={theme}
        onToggleTheme={toggleTheme}
        busy={busy}
        onRefresh={() => startTransition(() => router.refresh())}
      >{null}</NumbersHeader>
      <section className="mx-auto max-w-3xl px-5 py-7 sm:px-8">
        <h2 className="text-xl font-bold">友達メッセージ</h2>
        <p className="mt-1 text-sm text-[var(--nb-text-2)]">
          {preview && "サンプル表示 · "}新着順 · 日本時間
        </p>
        {!rows ? (
          <p role="alert" className="mt-8">読み込めませんでした。更新してください。</p>
        ) : rows.length === 0 ? (
          <p className="mt-8">表示できるメッセージはありません。</p>
        ) : (
          <ul className="mt-5 divide-y divide-[var(--nb-border)] border-y border-[var(--nb-border)]">
            {rows.map(({ owner_message, created_at }, index) => (
              <li key={created_at + index} className="py-5">
                <p dir="auto" className="whitespace-pre-wrap text-[17px] leading-8 [overflow-wrap:anywhere]">{owner_message}</p>
                <time dateTime={created_at} className="mt-2 block text-xs tabular-nums text-[var(--nb-text-2)]">
                  {postedAt.format(new Date(created_at))}
                </time>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-6 flex justify-between">
          {page > 1 && <Link prefetch={false} className={OUTLINE_BUTTON} href={`?page=${page - 1}`}>新しい投稿</Link>}
          {hasNext && <Link prefetch={false} className={`ml-auto ${OUTLINE_BUTTON}`} href={`?page=${page + 1}`}>以前の投稿</Link>}
        </div>
      </section>
    </main>
  );
}
