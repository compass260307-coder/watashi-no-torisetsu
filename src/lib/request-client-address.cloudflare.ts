// request-client-address.ts の Cloudflare 版。
// Cloudflare は、利用者が送ってきた x-forwarded-for を消さずに、その後ろへ実際のアドレスを
// 足す。先頭の値は利用者が自由に書けるので、回数制限の識別に使うとすり抜けられる。
// Cloudflare が入口で必ず付け直す cf-connecting-ip だけを使う。

export function platformClientAddress(request: Request): string | null {
  return request.headers.get("cf-connecting-ip")?.trim() || null;
}
