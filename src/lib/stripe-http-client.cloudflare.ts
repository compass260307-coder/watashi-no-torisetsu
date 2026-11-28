import Stripe from "stripe";

export type StripeHttpClient = NonNullable<
  NonNullable<ConstructorParameters<typeof Stripe>[1]>["httpClient"]
>;

// stripe-http-client.ts の Cloudflare 版。
// ビルドには Stripe SDK の Node.js 用が組み込まれ、既定では Node.js の https (接続を使い回す
// Agent) で通信する。Workers ではこの通信が応答を返さないまま止まり、決済画面の作成が
// 「Worker's code had hung」で失敗する。fetch を使う通信部品を明示して避ける。
// 署名の検証 (webhooks.constructEvent) は Node.js 用のままでよい (node:crypto は Workers で動く)。
export function platformStripeHttpClient(): StripeHttpClient | undefined {
  return Stripe.createFetchHttpClient();
}
