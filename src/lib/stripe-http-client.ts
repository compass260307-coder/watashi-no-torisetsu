import type Stripe from "stripe";

/** Stripe SDK の設定 (httpClient) に渡せる通信部品の型。 */
export type StripeHttpClient = NonNullable<
  NonNullable<ConstructorParameters<typeof Stripe>[1]>["httpClient"]
>;

// Stripe SDK が通信に使う部品 (Vercel 用)。何も返さず、SDK の既定 (Node.js の https) に任せる。
// Cloudflare 向けビルド (DEPLOY_TARGET=cloudflare) では next.config.ts の resolveAlias により
// stripe-http-client.cloudflare.ts に差し替わる。
export function platformStripeHttpClient(): StripeHttpClient | undefined {
  return undefined;
}
