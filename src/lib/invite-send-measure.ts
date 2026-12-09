// 招待を「押したのに、誰にも開かれない」の原因を絞るための計測（見た目・動きは変えない。2026-11-30〜）。
//
// 背景: 招待を押した人の約25%は、24時間たっても誰にも開かれない。人数で一番多いのは LINE だけを
//   押した人で、「送らずにやめた」のか「送ったが開かれなかった」のかが記録から分からない。
//   また、広告から来た人はどの送り方でも約2倍開かれないが、端末・ブラウザの種類が記録に無く、
//   アプリ内ブラウザ（X など）のせいかどうかを確かめられない。
//
// 足すもの（新しいイベント名は足さない。受け口の許可リストを変えずに済ませるため）:
//   1. friend_invite_clicked と tako_invite_ui_shown の metadata に browser / os を付ける。
//   2. 送るボタンを押したあと、ページを離れたか・どのくらいで戻ったかを、
//      tako_invite_ui_shown（surface: "invite_return"）で1回だけ記録する。
//        step: "returned" = 押してから WINDOW_MS 以内にページを離れ、そのあと戻ってきた
//                           （left_after_ms = 押してから離れるまで、away_ms = 離れていた時間）
//              "stayed"   = 押してから WINDOW_MS のあいだ、ページを離れなかった
//                           （LINE や X が開かなかった・コピーしたまま貼りに行かなかった）
//        どちらも無い = 離れたまま戻ってこなかった（または記録が届かなかった）
//        blips = 1秒未満の「一瞬隠れて戻る」の回数（離れたうちに数えない）。
//        ※ 2026-11-30 9:42〜の最初の版は一瞬の分も returned と記録した。blips の無い行で
//          away_ms が 1000 未満のものは、集計から除く。
//        channel / source は、押したときの friend_invite_clicked と同じ値。
//
// 集計するときの注意: tako_invite_ui_shown を「招待カードを見た」として数える集計は、
//   surface = "invite_return" の行を除く（人単位で数える分には、戻ってきた人は先にカードを
//   見ているので変わらない）。

import { track } from "@/lib/track";

/** 押してからこの時間のうちにページを離れなければ「離れなかった」と記録する。 */
const WINDOW_MS = 20_000;
/**
 * これより短い「離れて、すぐ戻る」は、離れたうちに数えない。Android の Chrome などは、LINE や X を
 * 開く直前に、ページが一瞬だけ隠れて戻る（本番の最初の記録が away_ms = 4 だった）。
 * そこで記録してしまうと、そのあとの本当に離れていた時間が取れない。
 */
const BLIP_MS = 1_000;
/** 離れていた時間の記録の上限（これより長く離れていた人は、この値で記録する）。 */
const AWAY_CAP_MS = 6 * 60 * 60 * 1000;

export type InviteBrowserDetails = { browser: string; os: string };

/**
 * ブラウザの種類（アプリ内ブラウザかどうか）と OS。ユーザーエージェントの文字列から大まかに分ける。
 * 文字列そのものは記録しない。アプリによっては普通のブラウザと見分けがつかない開き方をするため、
 * 「safari」「chrome」にはアプリ内から開いた分が混ざりうる。
 */
export function inviteBrowserDetails(): InviteBrowserDetails {
  try {
    const ua = navigator.userAgent || "";
    const isIos =
      /iPhone|iPad|iPod/.test(ua) ||
      // iPadOS は Mac を名乗る。タッチできる Mac は iPad とみなす。
      (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    const os = isIos
      ? "ios"
      : /Android/.test(ua)
        ? "android"
        : /Windows/.test(ua)
          ? "windows"
          : /Macintosh|Mac OS X/.test(ua)
            ? "mac"
            : "other";

    let browser: string;
    if (/\bLine\//i.test(ua)) browser = "line_app";
    else if (/Twitter/i.test(ua)) browser = "x_app";
    else if (/Instagram/i.test(ua)) browser = "instagram_app";
    else if (/FBAN|FBAV|FB_IAB/.test(ua)) browser = "facebook_app";
    else if (/musical_ly|BytedanceWebview|TikTok/i.test(ua)) browser = "tiktok_app";
    else if (/YJApp|Yahoo! ?JAPAN/i.test(ua)) browser = "yahoo_app";
    else if (/GSA\//.test(ua)) browser = "google_app";
    else if (os === "android" && /; wv\)/.test(ua)) browser = "other_app";
    // iOS のアプリ内 WebView は、ユーザーエージェントに「Safari/」が入らない。
    else if (os === "ios" && !/Safari\//.test(ua)) browser = "other_app";
    else if (/CriOS|Chrome\//.test(ua) && !/Edg\w*\/|OPR\/|SamsungBrowser/.test(ua)) browser = "chrome";
    else if (/Edg\w*\//.test(ua)) browser = "edge";
    else if (/SamsungBrowser/.test(ua)) browser = "samsung";
    else if (/FxiOS|Firefox\//.test(ua)) browser = "firefox";
    else if (/Safari\//.test(ua)) browser = "safari";
    else browser = "other";
    return { browser, os };
  } catch {
    return { browser: "unknown", os: "unknown" };
  }
}

/**
 * 送るボタンを押してページを離れ、戻ってきたときに window へ投げるイベント名。
 * 戻ってきた人へのメール登録の案内 (InviteReturnEmailPrompt) が受け取る。
 */
export const INVITE_RETURNED_EVENT = "torisetsu:invite-returned";

// 同時に見張るのは、最後に押した1回分だけ。
let stopWatching: (() => void) | null = null;

/**
 * 送るボタンを押した直後に呼ぶ。ページを離れたか・戻ったかを1回だけ記録する。
 * 招待カードが閉じられても見張りを続けるため、部品の中ではなくここで持つ。
 */
export function watchInviteReturn(params: {
  ownerToken?: string;
  inviteCode?: string;
  metadata: Record<string, unknown>;
}) {
  try {
    if (typeof document === "undefined") return;
    stopWatching?.();

    const pressedAt = Date.now();
    let leftAt: number | null = document.visibilityState === "hidden" ? pressedAt : null;
    let blips = 0;
    let done = false;

    const record = (details: Record<string, unknown>) => {
      if (done) return;
      done = true;
      cleanup();
      track("tako_invite_ui_shown", {
        ownerToken: params.ownerToken,
        inviteCode: params.inviteCode,
        metadata: { ...params.metadata, surface: "invite_return", ...details },
      });
    };

    const onVisibility = () => {
      const now = Date.now();
      if (document.visibilityState === "hidden") {
        if (leftAt === null && now - pressedAt <= WINDOW_MS) leftAt = now;
        return;
      }
      if (leftAt !== null && now - leftAt < BLIP_MS) {
        // 一瞬だけ隠れて戻った。離れていないものとして、見張りを続ける。
        blips += 1;
        leftAt = null;
        return;
      }
      if (leftAt !== null) {
        try {
          window.dispatchEvent(new CustomEvent(INVITE_RETURNED_EVENT));
        } catch {
          // 案内が出せなくても、計測は続ける。
        }
        record({
          step: "returned",
          left_after_ms: leftAt - pressedAt,
          away_ms: Math.min(now - leftAt, AWAY_CAP_MS),
          blips,
        });
      }
    };

    const timer = window.setTimeout(() => {
      // 離れている最中は、戻ってきたときに記録する。
      if (leftAt === null && document.visibilityState !== "hidden") record({ step: "stayed", blips });
    }, WINDOW_MS);

    function cleanup() {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      if (stopWatching === cleanup) stopWatching = null;
    }

    document.addEventListener("visibilitychange", onVisibility);
    stopWatching = cleanup;
  } catch {
    // 計測の失敗で、送る操作を止めない。
  }
}
