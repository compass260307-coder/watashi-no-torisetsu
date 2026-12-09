import { notFound } from "next/navigation";
import type { FullAccessBenefitKey, FullAccessTreasureCopy } from "@/components/result/FullAccessTreasure";

const BENEFIT_KEYS = ["sections", "bigdata", "book", "chat", "fortune", "aisho", "friends", "rawAnswers", "report", "wallpaper"] as const;
import { FullAccessTreasurePreviewClient } from "./FullAccessTreasurePreviewClient";

// ローカル専用: 結果ページの「アンロック」CTAで開く、完全版の宝箱クーポン演出を繰り返し確認する。
// ?offer=1 を付けると、¥699 の値札の画面を最初から開く（横並びの見比べページ compare が使う）。
// ?cta=文言 で購入ボタンの文言を指定できる。
// ?screen=current で本番の値札、refined（既定）で直した値札を開く。
// 値札の画面の文言の見比べ（2026-12-01、見比べページ copy が使う）:
//   ?hero=先頭のカードの2行目 &book=電子書籍の短い名前 &friends=友達診断の短い名前（改行は \n）
//   &report=分析レポートの短い名前 &chat=Aliceとチャットの短い名前 &order=2枚目以降の並び（book,chat,fortune,aisho,friends,rawAnswers,report をカンマで）
//   &lead=宝箱の見出し1行目|2行目 &guarantee=購入ボタンの下の行 &trust=0（信頼の1行を消す）&open=1（宝箱から自動で開く）
export default async function FullAccessTreasurePreviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const sp = await searchParams;
  const nl = (value: string | undefined) => (value ? value.replace(/\\n/g, "\n") : undefined);
  const lead = sp.lead?.split("|");
  const shorts = {
    ...(sp.book ? { book: nl(sp.book) } : {}),
    ...(sp.friends ? { friends: nl(sp.friends) } : {}),
    ...(sp.rawAnswers ? { rawAnswers: nl(sp.rawAnswers) } : {}),
    ...(sp.report ? { report: nl(sp.report) } : {}),
    ...(sp.chat ? { chat: nl(sp.chat) } : {}),
  };
  const order = sp.order
    ?.split(",")
    .filter((key): key is FullAccessBenefitKey => (BENEFIT_KEYS as readonly string[]).includes(key));
  const copy: FullAccessTreasureCopy = {
    ...(sp.hero ? { heroBody: sp.hero } : {}),
    ...(Object.keys(shorts).length > 0 ? { shorts } : {}),
    ...(lead && lead.length === 2 ? { lead: [lead[0], lead[1]] as const } : {}),
    ...(sp.guarantee ? { guarantee: sp.guarantee } : {}),
    ...(sp.trust === "0" ? { trust: false } : {}),
    ...(order && order.length > 0 ? { order } : {}),
  };
  return (
    <FullAccessTreasurePreviewClient
      startAtOffer={sp.offer === "1"}
      autoOpen={sp.open === "1"}
      initialCtaLabel={typeof sp.cta === "string" ? sp.cta : ""}
      initialPerkScreen={sp.screen === "current" ? "current" : "refined"}
      initialEntry={typeof sp.entry === "string" ? sp.entry : ""}
      copy={copy}
    />
  );
}
