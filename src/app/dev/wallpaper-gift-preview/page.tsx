import { notFound } from "next/navigation";
import { WallpaperGiftView } from "@/components/WallpaperGiftView";

// 完全版の10個目の特典「キャラの壁紙とアイコン」を保存する画面を確認するローカル専用プレビュー。
// 見本のデータ（なかよしペンギン）で出す。画像は public/dev-wallpaper-preview/ に手で置いた見本で、コミットしない。
export default function WallpaperGiftPreviewPage() {
  // UI確認専用。本番デプロイではページ自体を公開しない。
  if (process.env.NODE_ENV !== "development") notFound();

  const base = "/dev-wallpaper-preview/penguin_N";
  return (
    <WallpaperGiftView
      characterName="なかよしペンギン"
      accent="#F3DF7A"
      torisetsu={{ label: "あなたのトリセツ", src: `${base}_t.jpg`, fileName: "watashi-torisetsu.jpg" }}
      wallpapers={[
        { label: "昼の世界", src: `${base}_a.jpg`, fileName: "watashi-wallpaper-1.jpg" },
        { label: "フェルトの飾り板", src: `${base}_b.jpg`, fileName: "watashi-wallpaper-2.jpg" },
        { label: "夜", src: `${base}_c.jpg`, fileName: "watashi-wallpaper-3.jpg" },
      ]}
      icon={{ label: "アイコン", src: `${base}_icon.jpg`, fileName: "watashi-icon.jpg" }}
    />
  );
}
