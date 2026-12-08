import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";

// 完全版の特典「キャラの壁紙とアイコン」の画像を読む (ローカル開発用)。
// ファイルは private/wallpaper-gift/<slug>_<a|b|c|icon>.jpg に手で置く。128枚で約114MBあるので
// git には入れない (.gitignore)。本番 (Cloudflare 向けビルド) では wallpaper-gift-file.cloudflare.ts に
// 差し替わり、非公開の R2 から読む。認可は呼び出し側 (/report/[token]/wallpaper) が行う。
export async function readWallpaperGiftFile(fileName: string): Promise<Buffer> {
  return readFile(join(process.cwd(), "private", "wallpaper-gift", fileName));
}
