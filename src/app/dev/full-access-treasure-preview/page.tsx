import { notFound } from "next/navigation";
import { FullAccessTreasurePreviewClient } from "./FullAccessTreasurePreviewClient";

// ローカル専用: 結果ページの「アンロック」CTAで開く、完全版の宝箱クーポン演出を繰り返し確認する。
// ?offer=1 を付けると、¥699 の値札の画面を最初から開く（横並びの見比べページ compare が使う）。
// ?cta=文言 で購入ボタンの文言を指定できる。
export default async function FullAccessTreasurePreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ offer?: string; cta?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const sp = await searchParams;
  return (
    <FullAccessTreasurePreviewClient
      startAtOffer={sp.offer === "1"}
      initialCtaLabel={typeof sp.cta === "string" ? sp.cta : ""}
    />
  );
}
