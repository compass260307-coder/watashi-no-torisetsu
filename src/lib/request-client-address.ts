// 回数制限に使う、接続元のアドレス (Vercel 用)。
// Vercel は x-forwarded-for を自分で付け直すので、呼び出し側 (api-security.ts) の従来の読み方の
// ままで安全。ここでは何も返さず、従来の読み方に任せる。
// Cloudflare 向けビルド (DEPLOY_TARGET=cloudflare) では next.config.ts の resolveAlias により
// request-client-address.cloudflare.ts に差し替わる。

/** 配信基盤が保証する接続元のアドレス。基盤側の専用の値が無いときは null。 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function platformClientAddress(_request: Request): string | null {
  return null;
}
