import "server-only";

import { supabaseAdmin } from "@/lib/supabase-server";
import { hasFullAccess } from "@/lib/entitlements";
import { isUndiagnosedPlaceholderUser } from "@/lib/placeholder-user";
import {
  classifyThirtyTwoType,
  thirtyTwoCharacterSlug,
  thirtyTwoColor,
  thirtyTwoName,
  type ThirtyTwoTypeId,
} from "@/lib/thirty-two-types";
import type { WallpaperGiftProps } from "@/components/WallpaperGiftParts";
import type { BigFiveDimension } from "@/lib/types";

// 完全版の特典「キャラの壁紙とアイコン」(/report/[token]/wallpaper) の共通の決まり。
// 画面と画像の入口の両方が同じ条件で判定するため、ここにまとめている。

/** 1キャラぶんの画像の種類。t=あなたのトリセツ / a=昼の世界 / b=フェルトの飾り板 / c=夜 / icon=アイコン。 */
// t は小説の枠と入れ替える特典「あなたのトリセツ」の壁紙 (2026-12-11 本人が 105 を選んだ)。
export const WALLPAPER_GIFT_VARIANTS = ["t", "a", "b", "c", "icon"] as const;
export type WallpaperGiftVariant = (typeof WALLPAPER_GIFT_VARIANTS)[number];

export function isWallpaperGiftVariant(value: string): value is WallpaperGiftVariant {
  return (WALLPAPER_GIFT_VARIANTS as readonly string[]).includes(value);
}

/** 置き場所でのファイル名 (例: penguin_N_a.jpg)。 */
export function wallpaperGiftFileName(slug: string, variant: WallpaperGiftVariant): string {
  return `${slug}_${variant}.jpg`;
}

/** 保存するときのファイル名。 */
export function wallpaperGiftDownloadName(variant: WallpaperGiftVariant): string {
  if (variant === "icon") return "watashi-icon.jpg";
  if (variant === "t") return "watashi-torisetsu.jpg";
  return `watashi-wallpaper-${{ a: 1, b: 2, c: 3 }[variant]}.jpg`;
}

export type WallpaperGiftAccess =
  | { status: "not_found" }
  | { status: "undiagnosed"; userId: string }
  | { status: "locked" }
  | { status: "ok"; typeId: ThirtyTwoTypeId };

/**
 * token の持ち主がこの特典を受け取れるかを調べる。
 * 完全版を買った人だけが "ok" (10個目の特典は完全版のもの)。それ以外は画像を返さない。
 */
export async function resolveWallpaperGiftAccess(token: string): Promise<WallpaperGiftAccess> {
  const { data, error } = await supabaseAdmin
    .from("users")
    .select("id, diagnosis_completed_at, scores, display_name")
    .eq("owner_token", token)
    .maybeSingle();
  if (error) {
    console.error("[wallpaper-gift] users lookup error:", error);
  }
  if (!data) return { status: "not_found" };
  if (isUndiagnosedPlaceholderUser(data)) {
    return { status: "undiagnosed", userId: data.id as string };
  }
  if (!(await hasFullAccess(data.id as string))) return { status: "locked" };
  return {
    status: "ok",
    typeId: classifyThirtyTwoType(
      (data.scores ?? {}) as Partial<Record<BigFiveDimension, number>>,
    ),
  };
}

const WALLPAPER_LABELS: readonly { variant: WallpaperGiftVariant; label: string }[] = [
  { variant: "a", label: "昼の世界" },
  { variant: "b", label: "フェルトの飾り板" },
  { variant: "c", label: "夜" },
];

/**
 * 画面に渡す中身 (キャラ名・グループの色・画像4枚の行き先) を作る。
 * 保存の画面と、/me の上のバーで開くカードが同じものを使う。
 */
export function wallpaperGiftPropsFor(token: string, typeId: ThirtyTwoTypeId): WallpaperGiftProps {
  const slug = thirtyTwoCharacterSlug(typeId);
  const image = (variant: WallpaperGiftVariant, label: string) => ({
    label,
    // ?v= は再診断でタイプが変わったときに、端末に残った前のキャラの画像を出さないため。
    src: `/report/${encodeURIComponent(token)}/wallpaper/${variant}?v=${slug}`,
    fileName: wallpaperGiftDownloadName(variant),
  });
  return {
    characterName: thirtyTwoName(typeId),
    accent: thirtyTwoColor(typeId),
    torisetsu: image("t", "あなたのトリセツ"),
    wallpapers: WALLPAPER_LABELS.map(({ variant, label }) => image(variant, label)),
    icon: image("icon", "アイコン"),
  };
}
