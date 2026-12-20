import type { NextConfig } from "next";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { GENERATED_CHARACTER_ASSET_VERSION } from "./src/lib/asset-versions";

const projectRoot = dirname(fileURLToPath(import.meta.url));
const immutableAssetCacheControl = "public, max-age=31536000, immutable";
// Cloudflare Workers 向けビルド (DEPLOY_TARGET=cloudflare) かどうか。Vercel のビルドでは false。
const isCloudflareBuild = process.env.DEPLOY_TARGET === "cloudflare";

const immutableAssetHeaders = [
  {
    key: "Cache-Control",
    value: immutableAssetCacheControl,
  },
];

const nextConfig: NextConfig = {
  // /Users/wakan/package-lock.json を誤って workspace root と判定すると、
  // dev server が全ルートを 404 に落とすことがあるため明示する。
  outputFileTracingRoot: projectRoot,

  // Codexのアプリ内ブラウザはローカル画面を127.0.0.1で開くため、
  // localhostで起動したNext.js開発サーバーのクライアント処理を許可する。
  allowedDevOrigins: ["127.0.0.1"],

  images: {
    localPatterns: [
      // 既存のローカル画像はクエリなしで許可する。
      { pathname: "/**", search: "" },
      // 生成済みキャラ素材だけ、共有世代と一致する ?v= URL を許可する。
      {
        pathname: "/characters/**",
        search: `?v=${GENERATED_CHARACTER_ASSET_VERSION}`,
      },
    ],
  },

  // /report/[token]/pdf・/tako-report/[token]/pdf の headless Chromium。
  // バンドルせず node_modules からそのまま読み込む (バイナリ同梱パッケージのため
  // bundler を通すと壊れる)。
  // Cloudflare では Chromium を同梱せず、ブラウザ機能 (pdf-browser.cloudflare.ts) を使う。
  serverExternalPackages: isCloudflareBuild ? [] : ["@sparticuz/chromium", "puppeteer-core"],
  // ↑だけでは Lambda への file tracing に bin/ (brotli 圧縮バイナリ) が乗らず、
  // 本番で「input directory .../bin does not exist」で落ちる (2026-07-21 実測。
  // turbopack ビルドで顕在化)。PDF ルートには明示的にバイナリ一式を同梱する。
  outputFileTracingIncludes: {
    // Turbopack の route glob では [token] が文字クラスになるため * で一致させる。
    "/report/*/pdf": [
      // Cloudflare では Chromium も小説 PDF も同梱しない (ブラウザ機能と R2 を使う)。
      ...(isCloudflareBuild
        ? []
        : [
            "./node_modules/@sparticuz/chromium/bin/**",
            "./private/self-report-stories/*-vertical-story.pdf",
          ]),
    ],
    ...(isCloudflareBuild
      ? {}
      : { "/tako-report/*/pdf": ["./node_modules/@sparticuz/chromium/bin/**"] }),
  },
  webpack(config) {
    // BudouX のサーバー用 DOM には、ネイティブの canvas が不要な実装を使う。
    config.module.rules.push({
      test: /[\\/]budoux[\\/]module[\\/]dom\.js$/,
      resolve: { alias: { "linkedom$": "linkedom/worker" } },
    });
    return config;
  },
  turbopack: {
    root: projectRoot,
    // Cloudflare 向けビルドでだけ、基盤に依存する処理 (PDF ブラウザの起動、接続元の国とアドレス、
    // 画像の変換、同梱ファイルの読み込み、Stripe との通信、メールの送信) を Cloudflare 版に差し替える。
    ...(isCloudflareBuild
      ? {
          resolveAlias: {
            "@/lib/pdf-browser": "./src/lib/pdf-browser.cloudflare.ts",
            "@/lib/request-country": "./src/lib/request-country.cloudflare.ts",
            "@/lib/request-client-address": "./src/lib/request-client-address.cloudflare.ts",
            "@/lib/line-upgrade-image-render": "./src/lib/line-upgrade-image-render.cloudflare.ts",
            "@/lib/self-report-story-pdf": "./src/lib/self-report-story-pdf.cloudflare.ts",
            "@/lib/wallpaper-gift-file": "./src/lib/wallpaper-gift-file.cloudflare.ts",
            "@/lib/stripe-http-client": "./src/lib/stripe-http-client.cloudflare.ts",
            "@/lib/site-static-fetch": "./src/lib/site-static-fetch.cloudflare.ts",
            "@/lib/email-transport": "./src/lib/email-transport.cloudflare.ts",
            "@/lib/result-upgrade-dispatch": "./src/lib/result-upgrade-dispatch.cloudflare.ts",
          },
        }
      : {}),
  },
  experimental: {
    // 小さなJSファイルをまとめ、初回表示のリクエスト数を減らす (既定は 50000)。
    // 2026-11-24 実測: トップ 16→12 本、/diagnosis 20→14 本、1ページあたりの転送量は同じ。
    // 代わりにページ間で共有できるファイルが減るので、戻すときはこの1行を消す。
    turbopackChunking: { minChunkSize: 200000 },
  },

  async rewrites() {
    return {
      // After the filesystem check: never replace an existing chunk with a different build.
      fallback: [{
        source: "/_next/static/:assetPath(.*\\.js)",
        destination: "/api/static-asset-recovery",
      }],
    };
  },

  async headers() {
    return [
      // 確認用の環境 (SITE_NOINDEX=1 でビルド) は、検索エンジンに載せない。
      ...(process.env.SITE_NOINDEX === "1"
        ? [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }]
        : []),
      // ブラウザがページ遷移のたびにサイトアイコンを再検証しないよう、長期保存する。
      // favicon / apple-icon は Next.js が更新ごとのクエリ付きURLを HTML に出力する。
      // /icon-v2.png を差し替える場合は、ファイル名と参照先も同時に更新すること
      // (2026-11-25 に配色を変えたため /icon.png → /icon-v2.png へ切り替えた。
      //  旧 /icon.png は決済まわりが参照しているので残している)。
      ...["/favicon.ico", "/apple-icon.png", "/icon.png", "/icon-v2.png"].map((source) => ({
        source,
        headers: immutableAssetHeaders,
      })),
      // v3 など、URL 自体に世代番号を持つキャラ画像。差し替え時は新しい
      // ディレクトリへ切り替えるため、ブラウザへ1年間保存しても更新を妨げない。
      {
        source: "/characters/v:assetVersion(\\d+)/:path*",
        headers: immutableAssetHeaders,
      },
      // ファイル名を維持して再生成するアセットは、?v= が付いたURLだけを対象にする。
      // バージョンなしURLは Next.js の max-age=0 のまま残し、古い素材の固定化を防ぐ。
      ...[
        "/characters/:path*",
        "/og-characters/:path*",
        "/og-friend/:path*",
      ].map((source) => ({
        source,
        has: [{ type: "query" as const, key: "v" }],
        headers: immutableAssetHeaders,
      })),
    ];
  },

  async redirects() {
    return [
      // ナビの「性格タイプ」は /zukan 表記だが、図鑑の実ページは /zukan/all
      // (/zukan 直下に page.tsx は無く 404 になる) ため恒久リダイレクトで受ける。
      // ※ 旧「相互理解度」ページの URL は当初から /friend-evaluation のみで、
      //    改名に伴う旧 URL は存在しない (git 履歴確認済み) ので他のリダイレクトは不要。
      // 旧公開図鑑 /zukan/all は撤去し性格タイプページ /types に一本化。
      // /zukan と旧 /zukan/all の被リンク/インデックスを /types へ恒久転送。
      { source: "/zukan", destination: "/types", permanent: true },
      { source: "/zukan/all", destination: "/types", permanent: true },
      // 旧 self-result 系パス (Day 9 で /me/[token] に統合)。以前は各 page.tsx が
      // permanentRedirect していたが、ページを撤去し config redirect に一本化。
      // 過去発行 URL (完成通知メール/SNS/口コミ) を壊さないため恒久 301 で /me へ。
      // ※ /report/:ownerToken の /me 転送は撤去済み: 詳細レポート (課金特典) の
      //    実ページを /report/[token] に新設したため。旧リンクも同 token で
      //    レポート or ロック画面 (→/me 導線) に着地するので実害なし。
      { source: "/result/:ownerToken", destination: "/me/:ownerToken", permanent: true },
      { source: "/perceptions/:ownerToken", destination: "/me/:ownerToken", permanent: true },
      // /zukan/all (公開図鑑) は除外し、それ以外の /zukan/<token> のみ /me へ。
      { source: "/zukan/:ownerToken((?!all$).+)", destination: "/me/:ownerToken", permanent: true },
      // 旧 /friend 入口 (現行は /tako)。config redirect はクエリを転送先へ引き継ぐため、
      // 広告・共有リンクの utm_* / ttclid を着地先の計測で捕捉できる。
      { source: "/friend", destination: "/tako", permanent: false },
      { source: "/:locale(ko|en|id)/friend", destination: "/:locale/tako", permanent: false },
    ];
  },
};

export default nextConfig;
