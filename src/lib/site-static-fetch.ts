import "server-only";

// 自分のサイトの静的ファイル (public/ の画像など) を、サーバーの中から読む (Vercel 用)。
// Cloudflare 向けビルドでは site-static-fetch.cloudflare.ts に差し替わる (next.config.ts)。
export function fetchSiteStaticFile(url: URL): Promise<Response> {
  return fetch(url, { cache: "force-cache" });
}
