// 結果ページの URL (/me/... /tako/...) が 404 になり、開けなかった鍵がこの端末に保存された鍵
// そのものだったときの後始末。
//
// 2026-11-29 より前は、再診断のたびに結果 URL の鍵を作り直していた。そのため、別の端末やブラウザで
// 再診断した人の端末には、もう使えない古い鍵が残っている。トップ (HomeSessionRedirect) や下のナビは
// 保存された鍵の結果ページへ案内するので、そのままだと開くたびに同じ 404 に戻ってしまう。
//
// 1. ログイン中なら (HttpOnly cookie の session)、今の鍵をサーバーに聞き、保存し直して今の結果へ移る。
// 2. 今の鍵が分からなければ、古い鍵を案内に使う場所から外す。消さずに別の名前で残す
//    (DB の一時的な失敗で 404 になった場合でも、あとから戻せるように)。
// 通信に失敗したときは何もしない (鍵が本当に古いのか分からないため)。

const OWNER_TOKEN_KEY = "torisetsu_owner_token";
const RETIRED_OWNER_TOKEN_KEY = "torisetsu_owner_token_retired";
const SAFE_TOKEN = /^[A-Za-z0-9_-]{8,128}$/;
const RESULT_PATH = /^(\/(?:ko|en|id))?\/(me|tako)\/([^/]+)/;

export type StaleOwnerToken = {
  localePrefix: string;
  kind: "me" | "tako";
  failedToken: string;
};

/** 開けなかった結果 URL の鍵が、この端末に保存された鍵と同じなら、その情報を返す。 */
export function findStaleOwnerToken(pathname: string): StaleOwnerToken | null {
  const match = RESULT_PATH.exec(pathname);
  if (!match) return null;
  let failedToken = match[3];
  try {
    failedToken = decodeURIComponent(failedToken);
  } catch {
    // そのまま使う
  }
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(OWNER_TOKEN_KEY);
  } catch {
    return null; // 保存領域が使えない環境
  }
  if (!stored || stored !== failedToken) return null;
  return {
    localePrefix: match[1] ?? "",
    kind: match[2] as "me" | "tako",
    failedToken,
  };
}

export type StaleOwnerTokenOutcome = "recovered" | "retired" | "unknown";

export async function recoverStaleOwnerToken(
  stale: StaleOwnerToken,
): Promise<StaleOwnerTokenOutcome> {
  let current: string | null = null;
  try {
    const response = await fetch("/api/session/owner", {
      cache: "no-store",
      credentials: "same-origin",
    });
    if (!response.ok) return "unknown";
    const data = (await response.json()) as { ownerToken?: unknown } | null;
    const token = data?.ownerToken;
    if (typeof token === "string" && SAFE_TOKEN.test(token)) current = token;
  } catch {
    return "unknown";
  }

  if (current && current !== stale.failedToken) {
    try {
      localStorage.setItem(OWNER_TOKEN_KEY, current);
    } catch {
      // 保存できなくても、今回の移動には使える
    }
    window.location.replace(
      `${stale.localePrefix}/${stale.kind}/${encodeURIComponent(current)}`,
    );
    return "recovered";
  }

  try {
    localStorage.setItem(RETIRED_OWNER_TOKEN_KEY, stale.failedToken);
    localStorage.removeItem(OWNER_TOKEN_KEY);
  } catch {
    // 保存領域が使えない環境
  }
  return "retired";
}
