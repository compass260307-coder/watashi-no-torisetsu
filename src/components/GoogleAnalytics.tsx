import Script from "next/script";
import {
  buildGaInitScript,
  isThirdPartyMeasurementEnabled,
} from "@/lib/third-party-measurement";

// GA4 の gtag.js 本体ローダ + 初期化スニペット。
// 計測許可環境 (本番) かつ NEXT_PUBLIC_GA_MEASUREMENT_ID 設定済の場合のみ出力。
// 社内向けページ (/internal/) では gtag.js を読み込まず、page_view も送らない。
// 本人用 URL の合言葉は伏せてから送る (スクリプトの中身は third-party-measurement.ts)。
export default function GoogleAnalytics() {
  const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  const isProduction = isThirdPartyMeasurementEnabled();

  if (!isProduction || !gaId) return null;

  return (
    <Script id="google-analytics" strategy="afterInteractive">
      {buildGaInitScript(gaId)}
    </Script>
  );
}
