// 広告・解析タグ (GTM 経由の GA4 / Meta / TikTok / X) と、サーバーからの
// 広告媒体 CV 送信 (Meta CAPI / TikTok Events API) を許可してよい環境かを判定する。
//
// 本番 (Vercel の next build / 実行時は NODE_ENV=production) では、新しい環境変数を
// 設定しなくても従来どおり true を返す。次のいずれかに当たる場合だけ false:
//   1. NODE_ENV が production 以外 (next dev)
//   2. NEXT_PUBLIC_DISABLE_THIRD_PARTY_MEASUREMENT=1 (ローカルの next build / next start 用)
//   3. 開発用 Supabase (watashi-dev) に接続している
//      (ローカル production ビルドで 2 を設定し忘れた場合の最終防御)
//
// クライアントでもビルド時に値が埋め込まれるよう、process.env.X を直接参照すること。

// 開発用 Supabase のプロジェクト ref。公開 URL の一部であり秘密情報ではない。
const DEV_SUPABASE_PROJECT_REFS = ["umhgnunxeupvxnrvatde"];

export function isThirdPartyMeasurementEnabled(): boolean {
  if (process.env.NODE_ENV !== "production") return false;
  if (process.env.NEXT_PUBLIC_DISABLE_THIRD_PARTY_MEASUREMENT === "1") {
    return false;
  }
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  if (
    DEV_SUPABASE_PROJECT_REFS.some((ref) =>
      supabaseUrl.includes(`${ref}.supabase.co`),
    )
  ) {
    return false;
  }
  return true;
}

// 社内向けページ (/internal/ 以下) では、広告・解析タグを読み込まない。社内の閲覧が
// 広告媒体や GA の計測に混ざらないようにし、数値画面を軽くするため (2026-11-24)。
// 静的に描画するページの共通レイアウトから使うので、判定はブラウザ側で行う
// (サーバーで URL を読むと、全ページが動的な描画になってしまう)。
export const MEASUREMENT_EXCLUDED_PATH = /^\/internal(\/|$)/;

/** ブラウザで実行するスクリプトに埋め込む判定式 (今の URL が社内向けページなら true)。 */
export const MEASUREMENT_EXCLUDED_PATH_JS = `${MEASUREMENT_EXCLUDED_PATH.toString()}.test(window.location.pathname)`;

export function isMeasurementExcludedPath(pathname: string): boolean {
  return MEASUREMENT_EXCLUDED_PATH.test(pathname);
}

// 本人用 URL の合言葉 (owner_token) を、解析 (GA) に送る前に伏せる (2026-12-10)。
// /me/<合言葉>、/tako/<合言葉>、/report/<合言葉>/print、/tako-report/<合言葉>/print は
// 「知っている人だけが開ける URL」なので、合言葉の部分を固定の文字に置き換えてから送る。
// 言語の接頭辞 (/ko /en /id) が付いた形も同じ。
export const OWNER_TOKEN_PATH =
  /^((?:\/(?:ko|en|id))?\/(?:me|tako|report|tako-report)\/)[^/?#]+/;
const MASKED_OWNER_TOKEN = "masked";

/** パス (クエリやハッシュが続いていてもよい) の合言葉を伏せる。 */
export function maskOwnerTokenInPath(path: string): string {
  return path.replace(OWNER_TOKEN_PATH, `$1${MASKED_OWNER_TOKEN}`);
}

/** 自サイトの URL なら合言葉を伏せる。ほかのサイトの URL はそのまま返す。 */
export function maskOwnerTokenInUrl(url: string, origin: string): string {
  if (!url.startsWith(`${origin}/`)) return url;
  return origin + maskOwnerTokenInPath(url.slice(origin.length));
}

/**
 * GA の page_view に付ける値。page_location と page_referrer を明示しないと、
 * gtag.js がアドレスバーと document.referrer をそのまま送ってしまう。
 * page_referrer は、伏せる必要があるときだけ付ける (それ以外は gtag.js の既定のまま)。
 */
export function buildGaPageParams(input: {
  origin: string;
  /** page_path として送る値 (初回はパスのみ、遷移時はパス + クエリ)。 */
  pagePath: string;
  /** アドレスバーの URL (window.location.href)。 */
  href: string;
  /** 直前のページの URL。無ければ空文字。 */
  referrer: string;
}): { page_path: string; page_location: string; page_referrer?: string } {
  const params: { page_path: string; page_location: string; page_referrer?: string } = {
    page_path: maskOwnerTokenInPath(input.pagePath),
    page_location: maskOwnerTokenInUrl(input.href, input.origin),
  };
  const maskedReferrer = maskOwnerTokenInUrl(input.referrer, input.origin);
  if (maskedReferrer !== input.referrer) params.page_referrer = maskedReferrer;
  return params;
}

/**
 * GA4 の読み込みと初期化 (初回の page_view) を行う、ブラウザ用のスクリプト。
 * 静的に描画するページの共通レイアウトから使うので、判定はブラウザ側で行う。
 * 中の計算は buildGaPageParams と同じ結果になる (scripts/ga-owner-token-mask-test.mjs で照合)。
 */
export function buildGaInitScript(gaId: string): string {
  return `
        if (!${MEASUREMENT_EXCLUDED_PATH_JS}) {
          var gaLoader = document.createElement('script');
          gaLoader.async = true;
          gaLoader.src = 'https://www.googletagmanager.com/gtag/js?id=${gaId}';
          document.head.appendChild(gaLoader);
          window.dataLayer = window.dataLayer || [];
          window.gtag = function(){window.dataLayer.push(arguments);};
          window.gtag('js', new Date());
          var wtMask = function(p){return p.replace(${OWNER_TOKEN_PATH.toString()},'$1${MASKED_OWNER_TOKEN}');};
          var wtMaskUrl = function(u,o){return u.indexOf(o+'/')===0?o+wtMask(u.slice(o.length)):u;};
          var wtOrigin = window.location.origin;
          var wtParams = {
            page_path: wtMask(window.location.pathname),
            page_location: wtMaskUrl(window.location.href, wtOrigin),
          };
          var wtReferrer = document.referrer || '';
          var wtMaskedReferrer = wtMaskUrl(wtReferrer, wtOrigin);
          if (wtMaskedReferrer !== wtReferrer) wtParams.page_referrer = wtMaskedReferrer;
          window.gtag('config', '${gaId}', wtParams);
        }
      `;
}

// Only the English site requires an explicit opt-in. Missing, malformed and
// pre-rollout consent values must never enable English purchase measurement.
export const EN_MEASUREMENT_COOKIE = "wt_en_measurement_v1";
export const isEnglishPath = (path: string) => /^\/en(?:\/|$)/.test(path);

export function measurementChoice(cookies: string) {
  const entries = cookies.split(";").map((entry) => entry.trim())
    .filter((entry) => entry.startsWith(EN_MEASUREMENT_COOKIE + "="));
  if (entries.length !== 1) return null;
  const value = entries[0].slice(EN_MEASUREMENT_COOKIE.length + 1);
  return value === "granted" || value === "denied" ? value : null;
}

export function browserChoice() {
  try { return measurementChoice(document.cookie); } catch { return null; }
}

export function canMeasure() {
  return typeof window === "undefined" || !isEnglishPath(window.location?.pathname ?? "") ||
    browserChoice() === "granted";
}

export function purchaseMeasurementAllowed(metadata?: Record<string, string> | null) {
  return metadata?.locale !== "en" || metadata.ads_consent === "granted";
}
