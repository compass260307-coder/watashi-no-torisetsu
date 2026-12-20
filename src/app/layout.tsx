import { MeasurementGate, OtherLocales } from "@/components/en/MeasurementConsent";
import { DocumentLanguage } from "@/components/DocumentLanguage";
import { TOP_DESIGN_PRELOAD } from "@/lib/top-hero-background";
import { TOP_DESIGN_INIT } from "@/lib/top-design-test";
import { AnalyzingVeilHost } from "@/components/AnalyzingVeilHost";
import { BottomNav } from "@/components/BottomNav";
import { A11Y_STYLE_INIT_SCRIPT } from "@/lib/a11y-style";
import GoogleAnalytics from "@/components/GoogleAnalytics";
import GoogleAnalyticsTracker from "@/components/GoogleAnalyticsTracker";
import { LocaleUiBoundary } from "@/components/LocaleUiBoundary";
import { MEASUREMENT_INIT_SCRIPT } from "@/lib/verified-conversions";
import {
  isThirdPartyMeasurementEnabled,
  MEASUREMENT_EXCLUDED_PATH_JS,
} from "@/lib/third-party-measurement";
import { GLOBAL_SITE_NAME, JA_SITE_NAME } from "@/lib/locale-seo";
import { STATIC_ASSET_RECOVERY_SCRIPT } from "@/lib/static-asset-recovery.mjs";
import type { Metadata } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import { Suspense } from "react";
import "./globals.css";

const GOOGLE_TAG_MANAGER_ID = "GTM-K39CJGCF";
// 社内向けページ (/internal/) では読み込まない (MEASUREMENT_EXCLUDED_PATH)。
const GOOGLE_TAG_MANAGER_SCRIPT = `if(!${MEASUREMENT_EXCLUDED_PATH_JS})(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${GOOGLE_TAG_MANAGER_ID}');`;

// 丸ゴは「〜のトリセツ」ロゴレタリング (.wtr-logo-text) の固定文字だけに限定し、
// 必要8文字 (ワタシのトリセツ) のみの自前サブセット woff2 (約2KB) をセルフホストする。
// 価格表示は Noto Sans JP/KR の 700 (一時 M PLUS 化したが丸すぎるため撤回 2026-09-04)。
// 旧: next/font/google で 2 ウェイト読み込み → 日本語フォントは 1 ウェイト ≈ 125 分割
// woff2 になり、Vercel Edge Requests 課金の主因だったため (2026-09-04)。
// 動的文字 (ユーザー名/タイプ名) はシステム丸ゴ (.wtr-logo-name / globals.css 参照)。
// ライセンス: SIL OFL 1.1 (同ディレクトリ OFL-MPLUSRounded1c.txt / name テーブルにも保持)。
const mPlusRounded = localFont({
  src: "./fonts/mplus-rounded-1c-black-logo.woff2",
  weight: "900",
  display: "swap",
  variable: "--font-m-plus-rounded",
  // サブセット外の文字は CSS 側のフォールバック (Hiragino Maru 等) に確実に流す。
  // 自動メトリクス調整フォントを挟むと挙動が読みにくくなるため無効化。
  adjustFontFallback: false,
});

// 本文ゴシック (--font-noto-sans) は Noto Sans JP を「Google Fonts 直接配信」
// (16Personalities 日本語版と同方式) で読む (2026-09-04)。
//   - <head> の preconnect ×2 + <link rel="stylesheet"> で読み込む (下の GOOGLE_FONTS_CSS_URL)
//   - next/font/google は使わない (セルフホスト化されると Vercel Edge Requests 課金に戻るため)
//   - ウェイトは 400/700 のみ。woff2 は fonts.gstatic.com から配信され Vercel 側課金ゼロ
//   - フォールバックはヒラギノ/Meiryo (globals.css の :root 定義)
//   - /ko では html[lang="ko"] の変数上書きで JP woff2 を引かせない (globals.css 参照)
const GOOGLE_FONTS_CSS_URL =
  "https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;700&family=Noto+Sans:wght@400;600;700;800&display=swap";

const BASE_URL = "https://www.watashi-torisetsu.com";

// Day 12-C3: SNS媒体別＋キャンペーン別の新規流入元 first-touch キャプチャ。
// 描画の最上流で同期的に実行 (InAppBrowserModal / リダイレクト等の前) し、
// localStorage に保存する。ロジックは src/lib/acquisition.ts と同義 (最上流で
// 同期実行するためインライン化が必要)。
//   - source   : utm_source 優先 / なければ ref
//   - campaign : utm_campaign 優先 / なければ camp
//   - medium: utm_medium。TikTok広告と確定できる場合だけ paid_social を補完
//   - 着地URLの組はsessionStorageにも保存し、同じタブの遷移・再読込で維持
//   - LIFF はクエリを落とすので liff.state / state に退避された元クエリも見る
// ⚠️ source_user_id / generation (招待ツリー) とは無関係。
const ACQUISITION_CAPTURE_SCRIPT = `(function(){try{
var SK='wt_acq_source',CK='wt_acq_campaign',MK='wt_acq_medium',TK='wt_acq_touch_v2',SS='wt_acq_session_v2';
function pick(p){var s=p.get('utm_source')||p.get('ref'),c=p.get('utm_campaign')||p.get('camp'),m=p.get('utm_medium');if(!m&&s&&s.toLowerCase()==='tiktok'&&(c||p.get('ttclid')))m='paid_social';return{source:s,campaign:c,medium:m};}
var qp=new URLSearchParams(window.location.search);
var a=pick(qp);
if(!a.source&&!a.campaign&&!a.medium){var st=qp.get('liff.state')||qp.get('state');if(st){try{var d=decodeURIComponent(st);var i=d.indexOf('?');a=pick(new URLSearchParams(i>=0?d.slice(i+1):d));}catch(e){}}}
if(!a.source&&!a.campaign&&!a.medium)return;
try{sessionStorage.setItem(SS,JSON.stringify(a));}catch(e){}
if(!localStorage.getItem(TK)&&!localStorage.getItem(SK)&&!localStorage.getItem(CK)){
localStorage.setItem(TK,'1');
if(a.source)localStorage.setItem(SK,a.source);
if(a.campaign)localStorage.setItem(CK,a.campaign);
if(a.medium)localStorage.setItem(MK,a.medium);
}
}catch(e){}})();`;
// TikTok広告CV計測: ttclid + utm_* の着地時キャプチャ (last-touch)。
// 上の first-touch (wt_acq_*) とは別系統・別キー (wt_ad_*)。ロジックは
// src/lib/ad-attribution.ts と対 (読み出し側)。追跡パラメータを1つでも
// 含む着地は「新しいクリック」とみなしセット全体を置き換える
// (別キャンペーンの古い値が混ざり残らないように、無いキーは削除する)。
const AD_CLICK_CAPTURE_SCRIPT = `(function(){try{
var KEYS={ttclid:'wt_ad_ttclid',utm_source:'wt_ad_utm_source',utm_medium:'wt_ad_utm_medium',utm_campaign:'wt_ad_utm_campaign',utm_content:'wt_ad_utm_content'};
var qp=new URLSearchParams(window.location.search);
var hit=false;
for(var k in KEYS){if(qp.get(k)){hit=true;break;}}
if(!hit)return;
var vals={};for(var k in KEYS)vals[k]=qp.get(k);
if(!vals.utm_medium&&((vals.utm_source&&vals.utm_source.toLowerCase()==='tiktok'&&vals.utm_campaign)||vals.ttclid))vals.utm_medium='paid_social';
for(var k in KEYS){var v=vals[k];if(v)localStorage.setItem(KEYS[k],v);else localStorage.removeItem(KEYS[k]);}
}catch(e){}})();`;
// 流入元リファラー補完: 外部サイトからの着地時に referrer のホスト名だけを
// first-touch で保存する (wt_ref_host)。utm 無し流入 (検索・SNS内リンク等) の
// acquisition_source フォールバックに使う (読み出し/ホスト→source 変換は
// src/lib/acquisition.ts の resolveAcquisitionForSave)。
// 自ドメインは保存しない。アプリ内 webview は referrer が空のことが多く、
// その場合は従来どおり何も保存されない。
const REFERRER_CAPTURE_SCRIPT = `(function(){try{
var RK='wt_ref_host';
if(localStorage.getItem(RK))return;
var r=document.referrer;
if(!r)return;
var h=new URL(r).hostname;
if(!h||h===window.location.hostname)return;
if(/(^|\\.)watashi-torisetsu\\.com$/.test(h))return;
localStorage.setItem(RK,h);
}catch(e){}})();`;
// 16Personalities の SERP を参考に、キーワード直球タイトル + 会話調ベネフィット
// の説明文へ (2026-07-13)。サイト名は WebSite JSON-LD で別途表示されるため、
// タイトルは「無料性格診断テスト」を先頭に置く。
const SHARED_TITLE = "友達と作る無料性格診断テスト｜ワタシのトリセツ";
const SHARED_DESCRIPTION =
  "ビッグファイブ理論ベースの無料性格診断テスト。約3分で、16タイプ性格診断よりも細かい32タイプのキャラからあなたが見つかります。友達の回答で、自分では気づかない一面まで分かる自分だけの取扱説明書が完成。";
const NAVER_SITE_VERIFICATION = "1a6c30462dd160bccda48dddb946fcaaeba0047";

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),
  title: {
    default: SHARED_TITLE,
    // 日本語ページの接尾辞。ko/en/id は各ロケールの layout が独自テンプレートを持つ。
    template: `%s｜${JA_SITE_NAME}`,
  },
  description: SHARED_DESCRIPTION,
  applicationName: GLOBAL_SITE_NAME,
  keywords: [
    "ワタシのトリセツ",
    "私のトリセツ",
    "わたしのトリセツ",
    "ワタシの取説",
    "私の取説",
    "私の取扱説明書",
    "無料性格診断テスト",
    "性格診断テスト",
    "性格診断",
    "MBTI",
    "MBTI診断",
    "16タイプ",
    "キャラ診断",
    "32タイプ",
    "自己分析",
    "Big Five",
    "ビッグファイブ",
    "他己評価",
    "大学生",
    "友達",
    "取扱説明書",
    "トリセツ",
    "無料診断",
    "性格テスト",
  ],
  authors: [{ name: "ワタシのトリセツ運営" }],
  creator: "ワタシのトリセツ運営",
  publisher: "ワタシのトリセツ運営",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  openGraph: {
    type: "website",
    locale: "ja_JP",
    url: BASE_URL,
    siteName: GLOBAL_SITE_NAME,
    title: SHARED_TITLE,
    description: SHARED_DESCRIPTION,
    images: [
      {
        url: "/ogp-v6.jpg",
        width: 1200,
        height: 630,
        alt: "ワタシのトリセツ - 友達と作る、自分の取扱説明書",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SHARED_TITLE,
    description: SHARED_DESCRIPTION,
    images: ["/ogp-v6.jpg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  verification: {
    // Search Console 登録時に環境変数で差し替え (未設定時は google は出力されない)
    ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
      ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
      : {}),
    // Meta (Facebook) ビジネスマネージャのドメイン認証 (meta タグ方式)。
    other: {
      "facebook-domain-verification": "cr33tjgivkzknog0zudspl9sx2ssxz",
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // ローカル開発 (next dev / 開発用 Supabase) では本番 GTM コンテナを読み込まない。
  const thirdPartyMeasurementEnabled = isThirdPartyMeasurementEnabled();
  return (
    <DocumentLanguage className={mPlusRounded.variable}>
      <head>
        <script id="static-asset-recovery" dangerouslySetInnerHTML={{ __html: STATIC_ASSET_RECOVERY_SCRIPT }} />
        <OtherLocales><script id="measurement-init" dangerouslySetInnerHTML={{ __html: MEASUREMENT_INIT_SCRIPT }} /></OtherLocales>
        <meta name="naver-site-verification" content={NAVER_SITE_VERIFICATION} />
        {/* アクセシビリティスタイル: 保存済みの選択を初回描画の前に <html> へ反映する。 */}
        <script id="top-design-init" dangerouslySetInnerHTML={{ __html: TOP_DESIGN_INIT + TOP_DESIGN_PRELOAD }} />
        <script id="a11y-style-init" dangerouslySetInnerHTML={{ __html: A11Y_STYLE_INIT_SCRIPT }} />
        {/* Noto Sans JP: Google Fonts 直接配信 (@import ではなく link / preconnect 必須)。
            初期 HTML に言語を指定するため、/ko では
            globals.css の変数上書きにより JP woff2 は要求されない。 */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link rel="stylesheet" href={GOOGLE_FONTS_CSS_URL} />
      </head>
      <body
        className="min-h-dvh flex flex-col"
        // 全ページ共通のボトムナビ (fixed) に本文が隠れないよう、バー実測高
        // (56px 相当) + ナビの safe-area 余白と同じ量を最下部に確保する
        // (BottomNav の padding-bottom と一致させ、本文が隠れず二重スキマも防ぐ)。
        style={{
          paddingBottom: "calc(56px + max(env(safe-area-inset-bottom) - 14px, 0px))",
        }}
      >
        <OtherLocales>
          {thirdPartyMeasurementEnabled && (
            <noscript>
              <iframe
                src={`https://www.googletagmanager.com/ns.html?id=${GOOGLE_TAG_MANAGER_ID}`}
                height="0"
                width="0"
                style={{ display: "none", visibility: "hidden" }}
                title="Google Tag Manager"
              />
            </noscript>
          )}
          {/* Day 12-C3: 流入元 first-touch キャプチャ (最上流・同期実行) */}
          <script dangerouslySetInnerHTML={{ __html: ACQUISITION_CAPTURE_SCRIPT }} />
          {/* TikTok広告CV計測: ttclid + utm_* の last-touch キャプチャ (wt_ad_*) */}
          <script dangerouslySetInnerHTML={{ __html: AD_CLICK_CAPTURE_SCRIPT }} />
          {/* 流入元リファラー補完: 外部 referrer ホストの first-touch キャプチャ (wt_ref_host) */}
          <script dangerouslySetInnerHTML={{ __html: REFERRER_CAPTURE_SCRIPT }} />
        </OtherLocales>
        <Suspense fallback={null}>
          <LocaleUiBoundary>
            {children}
            {/* Keep this inner boundary: BottomNav's useSearchParams must not
                move the statically rendered page body to client-only rendering. */}
            <Suspense fallback={null}>
              <BottomNav />
            </Suspense>
          </LocaleUiBoundary>
        </Suspense>
        {/* 自己診断の解析待ち画面を、結果ページへの移動をまたいで出し続ける層。 */}
        <Suspense fallback={null}>
          <AnalyzingVeilHost />
        </Suspense>
        <MeasurementGate init={[MEASUREMENT_INIT_SCRIPT, ACQUISITION_CAPTURE_SCRIPT, AD_CLICK_CAPTURE_SCRIPT, REFERRER_CAPTURE_SCRIPT].join(";")}>
          <GoogleAnalytics />
          {thirdPartyMeasurementEnabled && (
            <Script id="google-tag-manager" strategy="afterInteractive">
              {GOOGLE_TAG_MANAGER_SCRIPT}
            </Script>
          )}
          <Suspense fallback={null}>
            <GoogleAnalyticsTracker />
          </Suspense>
        </MeasurementGate>
      </body>
    </DocumentLanguage>
  );
}
