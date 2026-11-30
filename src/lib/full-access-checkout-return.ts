// 宝箱の値札から決済画面へ進んだあと、買わずに戻ってきた人に、値札と特典の画面をもう一度だけ出すための記憶。
// 決済画面の「戻る」は checkout=cancelled 付きで戻るので別の案内（CheckoutCancelledNotice）が受け持つ。
// ここが受け持つのは、ブラウザの「戻る」などで何の印も付かずに戻ってきた人（2026-11-30）。
// 同じタブの中だけで覚える（sessionStorage）。個人を特定する値は入れない。

const LEFT_KEY = "torisetsu_full_access_checkout_left";
const SHOWN_KEY = "torisetsu_full_access_checkout_return_shown";
// これより前に決済画面へ進んだ分は、戻ってきても出さない（別の用事で開き直した人に出さないため）。
const RETURN_TTL_MS = 30 * 60 * 1000;

type CheckoutLeft = { source: string | null; path: string; at: number };

/** 決済画面へ移る直前に呼ぶ。どの導線から進んだかと、進んだページを覚える。 */
export function rememberFullAccessCheckoutLeft(source: string | undefined): void {
  try {
    const left: CheckoutLeft = { source: source ?? null, path: window.location.pathname, at: Date.now() };
    window.sessionStorage.setItem(LEFT_KEY, JSON.stringify(left));
  } catch {
    /* 覚えられなくても決済は進める */
  }
}

/**
 * 買わずに同じページへ戻ってきたときに1回だけ、進んだときの導線を返す（それ以外は null）。
 * 呼ぶと記憶は消える。同じタブで出すのは1回だけ。
 */
export function takeFullAccessCheckoutReturn(): { source: string | null } | null {
  try {
    const raw = window.sessionStorage.getItem(LEFT_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(LEFT_KEY);
    if (window.sessionStorage.getItem(SHOWN_KEY)) return null;
    // 決済の完了（paid / session_id / checkout=success）・キャンセル（checkout=cancelled）で戻ったときは、
    // それぞれの画面が受け持つ。買った人に値札を出し直さない。
    const params = new URLSearchParams(window.location.search);
    if (params.has("checkout") || params.has("paid") || params.has("session_id")) return null;
    const left = JSON.parse(raw) as Partial<CheckoutLeft>;
    if (
      typeof left.at !== "number" ||
      Date.now() - left.at > RETURN_TTL_MS ||
      left.path !== window.location.pathname
    ) {
      return null;
    }
    window.sessionStorage.setItem(SHOWN_KEY, "1");
    return { source: typeof left.source === "string" ? left.source : null };
  } catch {
    return null;
  }
}
