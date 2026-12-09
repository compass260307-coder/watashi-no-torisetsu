import type { Metadata } from "next";
import Link from "next/link";
import { phraseWrapJa } from "@/lib/ja-phrase";

export const metadata: Metadata = {
  title: "メールアドレスの確認",
  robots: { index: false, follow: false },
};

export default async function FriendNotifyEmailVerifiedPage({
  searchParams,
}: {
  searchParams: Promise<{ s?: string | string[] }>;
}) {
  const ok = (await searchParams).s === "ok";
  return (
    <main className="grid min-h-dvh place-items-center bg-white px-4 py-12">
      <div className="mx-auto max-w-[420px] text-center">
        <h1 className="mb-3 text-2xl [word-break:keep-all] [overflow-wrap:anywhere] font-black leading-tight text-[#2E2E5C]">
          {phraseWrapJa(ok ? "登録が終わりました" : "リンクの期限が切れました")}
        </h1>
        <p className="mb-8 text-sm [word-break:keep-all] [overflow-wrap:anywhere] font-bold leading-relaxed text-[#2E2E5C]/75">
          {phraseWrapJa(ok ? "友達があなたのことを答えたら、このアドレスにお知らせします。" : "このリンクは、もう使えません。")}
        </p>
        <Link href="/" className="inline-flex items-center justify-center rounded-full bg-[#2E2E5C] px-8 py-3.5 text-base font-black text-white shadow-[0_4px_0_#1b1b3e]">
          トップへ
        </Link>
      </div>
    </main>
  );
}
