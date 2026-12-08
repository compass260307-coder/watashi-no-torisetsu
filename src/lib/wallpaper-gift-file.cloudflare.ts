import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";

// wallpaper-gift-file.ts の Cloudflare 版。買った人だけに配る画像なので、公開の静的ファイル置き場
// ではなく、非公開の R2 バケット (wrangler.jsonc の r2_buckets binding "PRIVATE_FILES") に
// wallpaper-gift/<slug>_<a|b|c|icon>.jpg で置く。認可は呼び出し側 (/report/[token]/wallpaper) が行う。
type PrivateBucket = {
  get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | null>;
};

export async function readWallpaperGiftFile(fileName: string): Promise<Buffer> {
  const bucket = (getCloudflareContext().env as unknown as { PRIVATE_FILES?: PrivateBucket }).PRIVATE_FILES;
  if (!bucket) {
    throw new Error("[wallpaper-gift-file] PRIVATE_FILES binding is not configured");
  }
  const key = `wallpaper-gift/${fileName}`;
  const object = await bucket.get(key);
  if (!object) {
    throw new Error(`[wallpaper-gift-file] not found in R2: ${key}`);
  }
  return Buffer.from(await object.arrayBuffer());
}
