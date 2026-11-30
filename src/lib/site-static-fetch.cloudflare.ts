import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";

// 自分のサイトの静的ファイルを読む (Cloudflare Workers 用)。site-static-fetch.ts の Cloudflare 版。
// Route の Worker から同じゾーンのアドレスへ fetch すると、Worker ではなく DNS の先 (切り替え前の
// Vercel) へ行ってしまう。静的ファイルは Worker に同梱されているので、ASSETS 束縛から直接読む。
interface AssetsBinding {
  fetch(request: Request | string): Promise<Response>;
}

export function fetchSiteStaticFile(url: URL): Promise<Response> {
  const assets = (getCloudflareContext().env as unknown as { ASSETS?: AssetsBinding }).ASSETS;
  if (!assets) return fetch(url, { cache: "force-cache" });
  return assets.fetch(new Request(url.toString()));
}
