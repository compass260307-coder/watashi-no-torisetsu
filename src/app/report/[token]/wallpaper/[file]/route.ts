// 完全版の特典「キャラの壁紙とアイコン」の画像: GET /report/[token]/wallpaper/[file]
//
// [file] は a / b / c / icon。token の持ち主のタイプのキャラの画像だけを返す
// (ほかのキャラの画像は取れない)。
// 認可は画面 (/report/[token]/wallpaper) と同じ。買っていない人・不明な token には画像を返さない。

import { NextResponse } from "next/server";
import { readWallpaperGiftFile } from "@/lib/wallpaper-gift-file";
import {
  isWallpaperGiftVariant,
  resolveWallpaperGiftAccess,
  wallpaperGiftDownloadName,
  wallpaperGiftFileName,
} from "@/lib/wallpaper-gift";
import { thirtyTwoCharacterSlug } from "@/lib/thirty-two-types";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ token: string; file: string }>;
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { token, file } = await ctx.params;
  if (!isWallpaperGiftVariant(file)) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const access = await resolveWallpaperGiftAccess(token);
  if (access.status === "not_found") {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  if (access.status !== "ok") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const fileName = wallpaperGiftFileName(thirtyTwoCharacterSlug(access.typeId), file);
  try {
    const image = await readWallpaperGiftFile(fileName);
    return new NextResponse(new Uint8Array(image), {
      headers: {
        "Content-Type": "image/jpeg",
        "Content-Disposition": `inline; filename="${wallpaperGiftDownloadName(file)}"`,
        // 本人の端末にだけ控えを残す。再診断でタイプが変わると画面側が ?v= を変える。
        "Cache-Control": "private, max-age=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("[/report/wallpaper] image read failed:", { fileName, err });
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
}
