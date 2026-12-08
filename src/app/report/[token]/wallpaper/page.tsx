// 完全版の特典「キャラの壁紙とアイコン」を保存する画面: /report/[token]/wallpaper
//
// 購入のお知らせメールのボタンの着地先。token の持ち主のタイプのキャラの
// 壁紙3枚とアイコン1枚を出す。認可は /report/[token]/pdf と同じ考え方で、
// 買っていない人は自分の結果 (/me) へ送る (画像は出さない)。

import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { WallpaperGiftView } from "@/components/WallpaperGiftView";
import { getSession } from "@/lib/session";
import { resolveWallpaperGiftAccess, wallpaperGiftPropsFor } from "@/lib/wallpaper-gift";

export const metadata: Metadata = {
  title: "壁紙とアイコン",
  robots: { index: false, follow: false },
};

interface PageProps {
  params: Promise<{ token: string }>;
}

export default async function WallpaperGiftPage({ params }: PageProps) {
  const { token } = await params;
  const access = await resolveWallpaperGiftAccess(token);

  if (access.status === "not_found") notFound();
  if (access.status === "undiagnosed") {
    const current = await getSession();
    redirect(current?.id === access.userId ? "/diagnosis" : "/login");
  }
  if (access.status === "locked") {
    redirect(`/me/${encodeURIComponent(token)}`);
  }

  return <WallpaperGiftView {...wallpaperGiftPropsFor(token, access.typeId)} />;
}
