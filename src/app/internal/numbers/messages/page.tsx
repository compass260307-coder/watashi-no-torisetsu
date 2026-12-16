import type { Metadata } from "next";
import Link from "next/link";

import { NumbersMessages } from "@/components/internal/NumbersMessages";
import { isInternalDashboardViewer } from "@/lib/internal-numbers-access";
import { getSession } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "友達メッセージ",
  robots: { index: false, follow: false },
};

const PAGE_SIZE = 50;

export default async function InternalMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await getSession();
  if (!(await isInternalDashboardViewer(user))) {
    return (
      <main className="flex min-h-dvh flex-1 flex-col items-center justify-center gap-4 bg-white px-6 text-center text-[#0f1419]">
        <p className="text-sm leading-relaxed text-[#45505b]">
          このページは、許可されたアカウントでログインしているときだけ表示されます。
        </p>
        <Link
          href="/login"
          className="rounded-lg bg-[#0f1419] px-4 py-2 text-sm font-bold text-white"
        >
          ログインする
        </Link>
      </main>
    );
  }

  const requested = Number((await searchParams).page);
  const page = Number.isSafeInteger(requested) && requested > 0 && requested <= 1000000 ? requested : 1;
  const offset = (page - 1) * PAGE_SIZE;
  const { data, error } = await supabaseAdmin
    .from("friend_perceptions")
    .select("owner_message, created_at")
    .not("owner_message", "is", null)
    .neq("owner_message", "")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + PAGE_SIZE);

  return (
    <NumbersMessages
      page={page}
      rows={error ? null : data.slice(0, PAGE_SIZE).filter((row) => row.owner_message.trim())}
      hasNext={Boolean(data && data.length > PAGE_SIZE)}
    />
  );
}
