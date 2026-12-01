"use client";

// ロック中の「友達に評価してもらう」招待導線 (QR + シェアピル)。
// TakoLockedState / OthersPerceptionSection(/me) / 解除後 /tako で共用。課金導線は一切含めない。
//
// - シェアピル: 日本語・インドネシア語は LINE、韓国語は KakaoTalk、英語はどちらも非表示。
//   X(黒) / Facebook / その他は全言語で表示する。ラベル付きの塗りピルで
//   世界観に合わせる (色は CharacterShareButton と同系統)。
// - QR: 友達評価への招待URL (inviteCode 付き) を対面スキャン用に表示。
// - 見出し/長い注意書きは持たない (呼び出し側の文脈に委ねてシンプルに)。

import { useContext, useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { track } from "@/lib/track";
import { withRef } from "@/lib/acquisition-link";
import { KakaoTalkGlyph } from "@/components/icons/KakaoTalkGlyph";
import { shareToKakaoTalk, kakaoShareFeedback, kakaoShareMetadata, KO_FRIEND_INVITE_TEXT } from "@/lib/kakao-share";
import type { AppResultLocale } from "@/i18n/result";
import { InviteTrackOverrideContext } from "@/components/result/tako-invite-card-open";
import { TakoInviteCardLookContext } from "@/components/result/tako-invite-card-look";
import { TAKO_INVITE_CARD_LOOK_TEST_VERSION } from "@/lib/tako-invite-card-look";
import { inviteBrowserDetails, watchInviteReturn } from "@/lib/invite-send-measure";

interface LockedInviteShareProps {
  /** 友達評価の招待 URL (絶対 URL, /friend/[inviteCode])。 */
  inviteUrl: string;
  /** 横並びレイアウト用にQRとボタンを少し締める。 */
  compact?: boolean;
  /** QRを補助導線として折りたたみ、SNS・リンク共有を先に見せる。 */
  deferQr?: boolean;
  /** QRコードを出さない (折りたたみボタンごと非表示)。SNS・リンク共有だけにする。 */
  hideQr?: boolean;
  /**
   * 計測ソース。指定時のみ X/LINE/KakaoTalk/コピー タップで friend_invite_clicked を発火する
   * (metadata: { channel, source })。未指定 (ロック状態など) は無発火で挙動を変えない。
   */
  trackSource?: string;
  ownerToken?: string;
  inviteCode?: string;
  /**
   * QR 中央に重ねるキャラ顔画像 (丸抜き・白リング)。未開放ページ (TakoShareGate) と
   * 同じ見せ方。level="H" (30%欠損許容) に対し約34%幅の被覆で運用実績あり。
   */
  qrImageSrc?: string | null;
  locale?: AppResultLocale;
}

// 招待カードの出し分けの challenge (lib/tako-invite-card-look.ts、日本語だけ) で友達に届く文。
// お願い (教えて) ではなく、試してもらう形にする。
const CHALLENGE_SHARE_TEXT_JA =
  "私のこと何%分かってるか、試してみて！30問・登録なしだよ";

const SHARE_TEXT: Record<AppResultLocale, string> = {
  ja: "友達から見たわたしを教えて！「ワタシのトリセツ」で友達診断テストができるよ",
  ko: KO_FRIEND_INVITE_TEXT,
  en: "How do you see me? Answer 30 quick questions and compare your view with mine.",
  id: "Menurutmu aku seperti apa? Jawab 30 pertanyaan singkat dan bandingkan pandanganmu dengan penilaianku sendiri.",
};

// 吹き出しの中に「LINE」の文字が抜かれた、LINE のロゴ形。
function LineLogo({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63h2.386c.346 0 .627.285.627.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63.346 0 .628.285.628.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.282.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314" />
    </svg>
  );
}

export function LockedInviteShare({
  inviteUrl,
  compact = false,
  deferQr = false,
  hideQr = false,
  trackSource: baseTrackSource,
  ownerToken,
  inviteCode,
  qrImageSrc,
  locale = "ja",
}: LockedInviteShareProps) {
  // 上部バーから開いた招待カードは、計測名を上書きする (tako-invite-card-open.ts)。
  // trackSource が無い (計測しない) 置き場では、上書きがあっても計測しない。
  const trackOverride = useContext(InviteTrackOverrideContext);
  // 招待カードの見た目の出し分け (lib/tako-invite-card-look.ts)。対象でない置き場では null。
  const cardLook = useContext(TakoInviteCardLookContext);
  const cardLookDetails = cardLook
    ? { card_look: cardLook, card_look_test: TAKO_INVITE_CARD_LOOK_TEST_VERSION }
    : {};
  const trackSource = baseTrackSource ? (trackOverride?.source ?? baseTrackSource) : undefined;
  const trackSurface = baseTrackSource ? (trackOverride?.surface ?? baseTrackSource) : undefined;
  const [copied, setCopied] = useState(false);
  const [kakaoBusy, setKakaoBusy] = useState(false);
  const [kakaoNote, setKakaoNote] = useState("");
  const [qrOpen, setQrOpen] = useState(!deferQr);
  const rootRef = useRef<HTMLDivElement>(null);
  const uiShownFired = useRef(false);
  const isKorean = locale === "ko";
  const isEnglish = locale === "en";
  const isIndonesian = locale === "id";
  // 日本語と韓国語は同じ並び (メッセージアプリ / X / その他) と間隔にする。
  const usesCompactShareRow = locale === "ja" || isKorean;
  // 日本語は LINE を横幅いっぱいの主ボタンにし、X・その他は下に小さく並べる (2026-11-19)。
  // 招待の大半は LINE で送られる想定のため、押すものを1つに絞る。
  const lineIsPrimary = locale === "ja";
  // 出し分けの challenge: 届く文を「試してみて」の形にし、LINE・X のボタンはロゴを外して文字だけにする
  // (ロゴと文字の LINE・X が重なるため。日本語・友達0人の招待カードだけ)。
  const challengeLook = lineIsPrimary && cardLook === "challenge";
  const shareText = challengeLook ? CHALLENGE_SHARE_TEXT_JA : SHARE_TEXT[locale];

  // 解除後の「＋」タブはクリックだけでなく、招待UIが実際に見えたかも計測する。
  useEffect(() => {
    const element = rootRef.current;
    if (!trackSource || !element || typeof IntersectionObserver === "undefined") {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (uiShownFired.current || !entries.some((entry) => entry.isIntersecting)) {
          return;
        }
        uiShownFired.current = true;
        track("tako_invite_ui_shown", {
          ownerToken,
          inviteCode,
          metadata: { surface: trackSurface, ...cardLookDetails, ...inviteBrowserDetails() },
        });
        observer.disconnect();
      },
      { threshold: 0.5 },
    );
    observer.observe(element);
    return () => observer.disconnect();
    // cardLookDetails は cardLook だけで決まる。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardLook, inviteCode, ownerToken, trackSource, trackSurface]);

  // チャネル別に ?ref を付けて、この招待から来た友達の流入元 (acquisition_source) を計測する。
  const lineUrl = isKorean || isEnglish
    ? undefined
    : `https://line.me/R/msg/text/?${encodeURIComponent(
        `${shareText} ${withRef(inviteUrl, "line")}`,
      )}`;
  const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    shareText,
  )}&url=${encodeURIComponent(withRef(inviteUrl, "x"))}`;
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
    withRef(inviteUrl, "facebook"),
  )}`;

  const fire = (
    channel: "x" | "line" | "kakao" | "facebook" | "share" | "copy" | "native",
    details = {},
  ) => {
    if (!trackSource) return;
    const browserDetails = inviteBrowserDetails();
    track("friend_invite_clicked", {
      ownerToken,
      inviteCode,
      metadata: {
        channel,
        source: trackSource,
        ...(lineIsPrimary ? { ui: "line_primary" } : {}),
        ...cardLookDetails,
        ...browserDetails,
        ...details,
      },
    });
    // 押したあと、ページを離れたか・戻ったかを1回だけ記録する (lib/invite-send-measure.ts)。
    watchInviteReturn({
      ownerToken,
      inviteCode,
      metadata: { channel, source: trackSource, ...cardLookDetails, ...browserDetails },
    });
  };

  const copyInviteValue = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      return true;
    } catch {
      // クリップボード不可環境では何もしない (QR / 他ピルを使ってもらう)
      return false;
    }
  };

  const handleKakao = async () => {
    if (kakaoBusy) return;
    setKakaoBusy(true);
    setKakaoNote("");
    const url = withRef(inviteUrl, "kakao");
    const result = await shareToKakaoTalk({
      text: shareText,
      url,
      fallbackCopy: copyInviteValue,
    });
    setKakaoBusy(false);
    setKakaoNote(kakaoShareFeedback(result));
    if (result !== "unavailable" && result !== "cancelled") fire(result, kakaoShareMetadata(result));
  };

  const handleCopy = async () => {
    const succeeded = await copyInviteValue(withRef(inviteUrl, "copy"));
    if (succeeded) fire("copy");
  };

  const handleShare = async () => {
    const url = withRef(inviteUrl, "share");
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: isEnglish ? "Friend test invitation" : isKorean ? "친구 진단 초대" : isIndonesian ? "Undangan tes dari teman" : "友達診断に招待",
          text: shareText,
          url,
        });
        fire("share");
      } catch (error) {
        // 共有シートをユーザー自身が閉じた場合は、コピーへ切り替えない。
        if (error instanceof DOMException && error.name === "AbortError") return;
        const succeeded = await copyInviteValue(url);
        if (succeeded) fire("share");
      }
      return;
    }
    const succeeded = await copyInviteValue(url);
    if (succeeded) fire("share");
  };

  // 日本語はラベルが短い (LINE / X / その他) ので、ボタン幅をアイコン幅に合わせて間隔を詰める。
  // 他言語は "Facebook" などの長いラベルがあるため、従来の最小幅 64px を保つ。
  const shareButton = `group flex flex-col items-center gap-2 rounded-xl text-[12px] font-black text-[#4B4B66] outline-none focus-visible:ring-2 focus-visible:ring-[#5B5BEF]/45 focus-visible:ring-offset-4 ${
    usesCompactShareRow ? "min-w-12 md:min-w-14" : "min-w-[64px]"
  }`;
  const shareIcon =
    "flex h-12 w-12 items-center justify-center rounded-full shadow-[0_5px_14px_rgba(46,46,92,0.12)] transition-transform group-hover:-translate-y-0.5 group-active:scale-95 md:h-14 md:w-14";

  // 日本語版の X・その他ボタンの共通形。LINE と同じ高さ・形で横に並べる
  // (X は黒の塗り、その他は白地 + 枠線。色は各ボタン側で付ける)。
  const sideButton =
    "flex h-[52px] min-w-0 items-center justify-center gap-2 rounded-full border text-[15px] font-black outline-none transition focus-visible:ring-2 focus-visible:ring-[#5B5BEF]/45 focus-visible:ring-offset-2 active:scale-[0.98]";

  const qrPanel = (
    <div className="mx-auto w-full max-w-[248px] rounded-2xl bg-white p-4 shadow-[0_8px_24px_rgba(46,46,92,0.10)]">
      <div className="relative">
        <QRCodeSVG
          value={withRef(inviteUrl, "qr")}
          size={compact ? 216 : 248}
          className="h-auto w-full"
          bgColor="#FFFFFF"
          fgColor="#2E2E5C"
          level="H"
          marginSize={0}
        />
        {qrImageSrc && (
          <span className="absolute left-1/2 top-1/2 block w-[34%] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full bg-white ring-4 ring-white shadow-[0_2px_8px_rgba(46,46,92,0.18)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrImageSrc}
              alt=""
              className="block h-full w-full object-cover"
            />
          </span>
        )}
      </div>
    </div>
  );

  return (
    <div
      ref={rootRef}
      className={
        compact
          ? lineIsPrimary
            ? // 日本語: 見出しと左端をそろえるため、カードの横幅いっぱいに使う。
              // 新しい見た目 (sample) では、LINE のボタンに光を流す (globals.css)。
              cardLook === "sample"
              ? "invite-sample-shine w-full"
              : "w-full"
            : "mx-auto w-full max-w-[560px]"
          : "mx-auto max-w-[340px] md:max-w-[288px]"
      }
    >
      {lineIsPrimary ? null : (
      <p className="text-[13px] font-black text-[#2E2E5C]">
        {isEnglish ? "Send the invitation" : isKorean ? "초대 링크 보내기" : isIndonesian ? "Kirim undangan" : "招待リンクを送る"}
      </p>
      )}

      {lineIsPrimary ? (
        <>
          {/* 日本語: LINE を横幅いっぱいに置き、その下に X・その他を同じ形で横並びにする。 */}
          <a
            href={lineUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => fire("line")}
            className="flex h-[52px] w-full items-center justify-center gap-2.5 rounded-full bg-[#06C755] text-[16px] font-black text-white shadow-[0_6px_16px_rgba(6,199,85,0.22)] outline-none transition hover:bg-[#05B84E] focus-visible:ring-2 focus-visible:ring-[#06C755]/50 focus-visible:ring-offset-2 active:scale-[0.98]"
          >
            {challengeLook ? null : <LineLogo className="h-7 w-7 fill-white" />}
            {challengeLook ? "LINEで招待する" : "LINEで友達に送る"}
          </a>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <a
              href={xUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => fire("x")}
              className={`${sideButton} border-black bg-black text-white shadow-[0_6px_16px_rgba(0,0,0,0.16)] hover:border-[#2A2A2A] hover:bg-[#2A2A2A]`}
            >
              {challengeLook ? null : (
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-white" aria-hidden="true">
                  <path d="M18.244 2H21.5l-7.5 8.59L23 22h-6.844l-5.357-7.012L4.66 22H1.4l8.04-9.196L1 2h6.998l4.84 6.4Zm-1.2 18h1.846L7.04 4H5.09l11.954 16Z" />
                </svg>
              )}
              Xで送る
            </a>
            <button
              type="button"
              onClick={handleShare}
              className={`${sideButton} border-[#DADBE8] bg-white text-[#2E2E5C] shadow-[0_3px_10px_rgba(46,46,92,0.06)] hover:border-[#5B5BEF]/45 hover:bg-[#FAFAFF]`}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#5B5BEF]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 16V3" />
                <path d="m7 8 5-5 5 5" />
                <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
              </svg>
              その他
            </button>
          </div>
        </>
      ) : (
        <>
        {/* SNSを主導線にする。大きな丸アイコン + ラベルで、共有先を一目で選べる。 */}
        <div
          className={`mt-3 flex items-start ${
            // 日本語はアイコン同士を近づける (他言語は長いラベルがあるため従来の間隔)
            usesCompactShareRow ? "gap-3.5 md:gap-4" : "gap-4 md:gap-5"
          }`}
        >
          {isKorean ? (
            <button
              type="button"
              onClick={handleKakao}
              disabled={kakaoBusy}
              aria-busy={kakaoBusy}
              className={shareButton}
            >
              <span className={`${shareIcon} bg-[#FEE500] text-[#3C1E1E]`}>
                <KakaoTalkGlyph className="h-6 w-6" />
              </span>
              카카오톡
            </button>
          ) : isEnglish ? null : (
            <a
              href={lineUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => fire("line")}
              className={shareButton}
            >
              <span className={`${shareIcon} bg-[#06C755]`}>
                <LineLogo className="h-7 w-7 fill-white md:h-8 md:w-8" />
              </span>
              LINE
            </a>
          )}
          <a
            href={xUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => fire("x")}
            className={shareButton}
          >
            <span className={`${shareIcon} bg-black`}>
              <svg viewBox="0 0 24 24" className="h-5 w-5 fill-white" aria-hidden="true">
                <path d="M18.244 2H21.5l-7.5 8.59L23 22h-6.844l-5.357-7.012L4.66 22H1.4l8.04-9.196L1 2h6.998l4.84 6.4Zm-1.2 18h1.846L7.04 4H5.09l11.954 16Z" />
              </svg>
            </span>
            X
          </a>
          {/* 日本語・韓国語は Facebook を出さない (選択肢を絞る。「その他」の共有メニューからは送れる)。 */}
          {usesCompactShareRow ? null : (
            <a
              href={facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => fire("facebook")}
              className={shareButton}
            >
              <span className={`${shareIcon} bg-[#1877F2]`}>
                <svg viewBox="0 0 24 24" className="h-6 w-6 fill-white" aria-hidden="true">
                  <path d="M13.6 22v-9h3l.45-3.5H13.6V7.27c0-1.01.28-1.7 1.74-1.7h1.86V2.44A24.8 24.8 0 0 0 14.5 2C11.83 2 10 3.63 10 6.62V9.5H7V13h3v9h3.6Z" />
                </svg>
              </span>
              Facebook
            </a>
          )}
          <button
            type="button"
            onClick={handleShare}
            className={shareButton}
          >
            <span className={`${shareIcon} bg-[#EEEEFF] text-[#5B5BEF]`}>
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 16V3" />
                <path d="m7 8 5-5 5 5" />
                <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
              </svg>
            </span>
            {isEnglish ? "More" : isKorean ? "기타" : isIndonesian ? "Lainnya" : "その他"}
          </button>
        </div>
        </>
      )}

      {lineIsPrimary ? (
        // 日本語: 小見出しを置かず、URL とコピーを細い1行にまとめる。
        <button
          type="button"
          onClick={handleCopy}
          aria-label="招待リンクをコピー"
          className="mt-4 flex h-11 w-full items-center gap-2.5 rounded-full bg-[#F4F4F9] pl-4 pr-1.5 text-left outline-none transition hover:bg-[#EEEEF6] focus-visible:ring-2 focus-visible:ring-[#5B5BEF]/40"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-[#8A8AA3]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5" />
            <path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5" />
          </svg>
          <span className="min-w-0 flex-1 truncate text-[12.5px] font-bold text-[#73738A]">
            {withRef(inviteUrl, "copy")}
          </span>
          <span
            aria-live="polite"
            className={`flex h-8 shrink-0 items-center rounded-full px-3.5 text-[12px] font-black transition ${
              copied ? "bg-[#5B5BEF] text-white" : "bg-white text-[#5B5BEF] shadow-[0_1px_4px_rgba(46,46,92,0.10)]"
            }`}
          >
            {copied ? "コピーしました" : "コピー"}
          </span>
        </button>
      ) : (
      <>
      {/* URL全体をコピーできるフィールド。長いURLは一行で省略する。 */}
      {/* QRなし (hideQr) のカードは、コピー完了の知らせをこのラベルの位置に出す。
          下に知らせ用の1行を空けておく必要がなくなり、カード下の余白が詰まる。 */}
      <p
        aria-live={hideQr ? "polite" : undefined}
        className={`mt-5 text-[12px] font-black ${
          hideQr && (copied || kakaoNote) ? "text-[#5B5BEF]" : "text-[#2E2E5C]/65"
        }`}
      >
        {/* QRなしのカードでは、カカオトーク共有の結果もここに出す (下の知らせ行が無いため)。 */}
        {hideQr && kakaoNote
          ? kakaoNote
          : hideQr && copied
          ? isEnglish ? "Link copied" : isKorean ? "링크를 복사했어요" : isIndonesian ? "Tautan disalin" : "リンクをコピーしました"
          : isEnglish ? "Invitation link" : isKorean ? "초대 링크 복사" : isIndonesian ? "Tautan undangan" : "招待リンクをコピー"}
      </p>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={isEnglish ? "Copy invitation link" : isKorean ? "초대 링크 복사" : isIndonesian ? "Salin tautan undangan" : "招待リンクをコピー"}
        className="mt-2 flex w-full items-center gap-3 rounded-xl border border-[#DADBE8] bg-white px-4 py-3.5 text-left shadow-[0_3px_12px_rgba(46,46,92,0.06)] outline-none transition hover:border-[#5B5BEF]/45 focus-visible:ring-2 focus-visible:ring-[#5B5BEF]/40"
      >
        <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-[#5A5A72] md:text-[14px]">
          {withRef(inviteUrl, "copy")}
        </span>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EEEEFF] text-[#5B5BEF]">
          {copied ? (
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12l5 5L20 6" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="9" y="9" width="11" height="11" rx="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
          )}
        </span>
      </button>
      {hideQr ? null : (
        <p aria-live="polite" className="mt-1.5 min-h-5 text-[11px] font-bold text-[#5B5BEF]">
          {kakaoNote || (copied ? (isEnglish ? "Link copied" : isKorean ? "링크를 복사했어요" : isIndonesian ? "Tautan disalin" : "リンクをコピーしました") : "")}
        </p>
      )}
      </>
      )}

      {/* QRは補助導線。ユーザーが選んだ時だけ展開する。 */}
      {hideQr ? null : deferQr ? (
        <div className="mt-1 border-t border-[#E8E8F1] pt-3">
          <button
            type="button"
            onClick={() => setQrOpen((open) => !open)}
            aria-expanded={qrOpen}
            className="mx-auto flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] font-black text-[#5B5BEF] outline-none hover:bg-[#F4F4FF] focus-visible:ring-2 focus-visible:ring-[#5B5BEF]/40"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <rect x="3" y="3" width="6" height="6" rx="1" />
              <rect x="15" y="3" width="6" height="6" rx="1" />
              <rect x="3" y="15" width="6" height="6" rx="1" />
              <path d="M15 15h2v2h-2zM19 15h2v6h-6v-2M15 19h2" />
            </svg>
            {qrOpen
              ? isEnglish
                ? "Hide QR code"
                : isKorean
                ? "QR 코드 닫기"
                : isIndonesian
                  ? "Tutup kode QR"
                  : "QRコードを閉じる"
              : isEnglish
                ? "Show QR code"
                : isKorean
                ? "QR 코드 표시"
                : isIndonesian
                  ? "Tampilkan kode QR"
                  : "QRコードを表示"}
            <svg viewBox="0 0 20 20" className={`h-4 w-4 transition-transform ${qrOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="m5 7.5 5 5 5-5" />
            </svg>
          </button>
          {qrOpen ? (
            <div
              className="mt-3"
              role="img"
              aria-label={isEnglish ? "Friend test invitation QR code" : isKorean ? "친구 진단 초대 QR 코드" : isIndonesian ? "Kode QR undangan tes teman" : "友達評価ページへの招待QRコード"}
            >
              {qrPanel}
              <p className="mt-2.5 text-center text-[12px] font-bold text-[#2E2E5C]/50">
                {isEnglish
                  ? "Ask a nearby friend to scan this code"
                  : isKorean
                  ? "친구의 스마트폰으로 QR 코드를 스캔해 주세요"
                  : isIndonesian
                    ? "Minta teman di dekat Anda memindai kode ini"
                    : "近くにいる友達に読み取ってもらってください"}
              </p>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="mt-4" role="img" aria-label={isEnglish ? "Friend test invitation QR code" : isKorean ? "친구 진단 초대 QR 코드" : isIndonesian ? "Kode QR undangan tes teman" : "友達評価ページへの招待QRコード"}>
          {qrPanel}
        </div>
      )}
    </div>
  );
}
