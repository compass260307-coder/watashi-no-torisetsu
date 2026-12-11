// 完全版の10個目の特典「キャラの壁紙とアイコン」を保存する画面のビュー (静的JSX)。
//
// 購入のお知らせメールのボタンから開く画面と、/dev/wallpaper-gift-preview
// (ローカルUI確認用) の両方から使うため切り出している (2026-12-08)。
// 見た目は /purchase-complete (PurchaseCompleteView) の部品の形にそろえる。
// 画像の置き場所と、買った人だけに見せる判定はページ側の責務で、ここには置かない。

import TopFooter from "@/components/top/TopFooter";
import TopHeader from "@/components/top/TopHeader";

import {
  WALLPAPER_GIFT_NOTE,
  WallpaperGiftSections,
  type WallpaperGiftProps,
} from "@/components/WallpaperGiftParts";

export type { WallpaperGiftImage, WallpaperGiftProps } from "@/components/WallpaperGiftParts";

const FONT_STACK =
  "var(--font-noto-sans), 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', Meiryo, sans-serif";

const NAVY = "#2E2E5C";

export function WallpaperGiftView({ characterName, accent, torisetsu, wallpapers, icon }: WallpaperGiftProps) {
  return (
    <>
      <TopHeader locale="ja" />
      <main
        className="flex flex-1 flex-col items-center px-5 py-10"
        style={{ fontFamily: FONT_STACK, backgroundColor: "#F1F1F7" }}
      >
        <div className="mb-6 w-full max-w-[420px] text-center">
          <p className="text-[12px] font-black tracking-[0.08em]" style={{ color: "#8A8AA3" }}>
            完全版の特典
          </p>
          <h1 className="mt-1 text-[22px] font-black leading-[1.4]" style={{ color: NAVY }}>
            {characterName}の
            <br />
            壁紙とアイコン
          </h1>
          <span aria-hidden="true" className="mx-auto mt-3 block h-1 w-12 rounded-full" style={{ backgroundColor: accent }} />
          <p className="mt-4 text-[13px] font-bold leading-[1.8]" style={{ color: "#77778F" }}>
            {WALLPAPER_GIFT_NOTE}
          </p>
        </div>

        <WallpaperGiftSections
          characterName={characterName}
          accent={accent}
          torisetsu={torisetsu}
          wallpapers={wallpapers}
          icon={icon}
        />
      </main>
      <TopFooter />
    </>
  );
}
