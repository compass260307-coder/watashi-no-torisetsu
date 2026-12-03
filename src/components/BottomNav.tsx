"use client";

import { withTakoEntry } from "@/lib/tako-entry";
import { useNavigationCopy, useNavigationText } from "@/i18n/ui/use-navigation-copy";

// 自己診断完了後に表示する下部固定ナビ (16personalities 風)。ハンバーガーメニューの代替。
//   - fixed bottom-0 全幅・白地・上端 0.5px 境界線 + 淡い上向き影・角丸なし。
//   - 中身は max-w-[480px] 中央寄せ (スマホは全幅を均等分割・PCはアプリ風に中央)。
//   - 5列均等 grid。各列アイコン(インラインSVG 32px)+ラベル(11px)縦積み。
//   - 配色: 通常タブは濃いネイビー #2A3A5C、鍵付きタブだけ薄いグレー #9BA3B4 (2026-11-19 指示)。
//   - 現在地のタブは、列いっぱいの淡い地色で示す (2026-11-26 指示。上端の短いバーから変更)。
//     地色は iOS セーフエリアの余白まで伸ばし、バーの下端まで塗る。
//   - iOS セーフエリア: paddingBottom: env(safe-area-inset-bottom)。
//   - アクティブ判定は usePathname()。トリセツ(2) の URL は既存 HamburgerMenu と同じく
//     localStorage torisetsu_owner_token から /me/[token] を解決 (無ければ /diagnosis)。

import { DeferredPaywallOverlay as PaywallOverlay } from "@/components/DeferredOverlays";
import {
  TakoLockPopover,
  type DiagnosisLockTarget,
} from "@/components/TakoLockPopover";
import { preloadPaywall } from "@/lib/paywall-loader";
import { accessPaywallVersionForLocale } from "@/lib/access-products";
import {
  ME_ATTENTION_GRANTED_EVENT,
  ME_ATTENTION_PENDING_KEY,
} from "@/lib/me-attention";
import { DIRECT_PAYWALL_SOURCE } from "@/lib/paywall-source";
import {
  FORTUNE_LOCK_REQUEST_EVENT,
  type FortuneLockRequestDetail,
} from "@/lib/fortune-switch";
import {
  TAKO_ATTENTION_GRANTED_EVENT,
  TAKO_BUBBLE_REPLAY_EVENT,
  TAKO_ATTENTION_NEW_ANSWER_KEY,
  TAKO_ATTENTION_PENDING_KEY,
} from "@/lib/tako-attention";
import {
  TAKO_BUBBLE_COPY_TEXT,
  isTakoBubbleCopy,
  takoBubbleCopyForRound,
  type TakoBubbleCopy,
} from "@/lib/tako-bubble-copy";
import { track } from "@/lib/track";
import { trackingPageFromPathname } from "@/lib/tracking-page";
import { useCourseNavigationAccess } from "@/lib/use-course-navigation-access";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactElement,
} from "react";

const UNMEI_COURSE_PRODUCTS = ["premium_bundle"] as const;
const ALICE_COURSE_PRODUCTS = ["full_access", "premium_bundle"] as const;
const TAROT_COURSE_PRODUCTS = ["full_access"] as const;
// 相性は完全版 (¥499) で解放する (2026-11-19 指示: 未課金は下部ナビで鍵)。
const AISHO_COURSE_PRODUCTS = ["full_access"] as const;
const FULL_ACCESS_PAYWALL_IMAGE =
  "/pricing/full-access-connection-felt-transparent.png";
const FORTUNE_PAYWALL_IMAGE =
  "/pricing/premium-destiny-felt-transparent.png";
const UNMEI_PAYWALL_HASH = "#unlock-unmei";
const TAROT_PAYWALL_HASH = "#unlock-tarot";

type CourseLockTarget = "hoshiyomi" | "unmei" | "tarot" | "aisho" | "full";
// 未課金の人の下部ナビ「完全版」タブから宝箱を開いた導線 (日本語のみ)。
const NAV_FULL_ACCESS_SOURCE = "nav_full_access";
const FULL_COURSE_PRODUCTS = ["full_access"] as const;

// 通常タブの文字・アイコン色 (ブランドのディープネイビー)。
const ACTIVE = "#2A3A5C";
// 鍵付き・準備中のタブだけ薄く表示する (2026-11-19 指示)。
const LOCKED = "#9BA3B4";
// 現在地のタブに敷く淡い地色 (ネイビーを白地に薄く重ねた色)。
const ACTIVE_BG = "rgba(42,58,92,0.08)";
// nav 自体の下余白 (iOS ホームインジケーター用) と同じ量。現在地の地色をここまで伸ばす。
const NAV_SAFE_AREA_PADDING = "max(env(safe-area-inset-bottom) - 14px, 0px)";

// 下部固定CTA (StickyCtaFooter / Floating* CTA) を持つフロー系ページでは、
// ナビと衝突する / フローに集中させたいため表示しない。前方一致で判定。
//   - /friend/   : /friend/{招待コード} の友達回答フロー (StickyCtaFooter)。末尾スラッシュ必須で
//                  /friend-evaluation (オーナー管理ハブ・ナビ非対象) と /friend (招待無し) は対象外。
//   - /evaluate/ : 友達評価の着地/完了ページ (FloatingDiagnosisCta 等・ナビの目的地ではない)
//   - /share/    : キャラシェアの獲得ランディング (新規向け・診断CTA 1点に集中させる)
// ※ /me・/tako・/ は「ナビの目的地」なので (フローティングCTAがあっても) ナビは表示したまま。
//   友達診断タブは /friend-evaluation ではなく /tako/[token] を指す。
const HIDE_ON_PREFIXES = [
  "/friend/",
  // /evaluate/sent (評価送信後の案内ページ) ではナビを出す (2026-08-04:
  // 未診断者への「自己診断」誘いバッジの受け皿。旧: /evaluate/ 全体を非表示)。
  // /evaluate/result は本人向け結果表示のため従来どおり非表示。
  "/evaluate/result/",
  "/ko/friend/",
  "/ko/evaluate/result/",
  "/en/friend/",
  "/en/evaluate/result/",
  "/id/friend/",
  "/id/evaluate/result/",
  "/share/",
  "/ko/share/",
  "/en/share/",
  "/id/share/",
  "/report/", // 自己診断PDF生成専用ページ
  "/en/report/",
  "/id/report/",
  "/tako-report/", // PDF生成専用ページ (印刷にナビを写さない)
  "/en/tako-report/",
  "/id/tako-report/",
  "/line/", // LINE内ブラウザ専用ページ (Plus LP/決済着地)。固定CTAと衝突するためナビ非表示
  "/internal/", // 社内向けの数値画面
  "/liff", // LIFF入口 (即リダイレクトのつなぎページ)。サイトchromeは出さない
];

function ClipboardIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5" y="4" width="14" height="17" rx="2.5" stroke="currentColor" strokeWidth="2" />
      <path d="M9 3.5h6a1 1 0 0 1 1 1V6a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M8.5 11h7M8.5 15h5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9" cy="8" r="3.2" stroke="currentColor" strokeWidth="2" />
      <path d="M3.5 19.5c0-3 2.5-5 5.5-5s5.5 2 5.5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M16 5.5a3.2 3.2 0 0 1 0 6.2M17.5 14.6c2 .6 3.5 2.4 3.5 4.9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

// 相性 (大小2つのハートが重なる)。日本語の下部ナビ用 (2026-11-20 に2つの円から変更)。
//   手前のハートは白で塗り、奥のハートとの重なりを隠す (TarotCardsIcon と同じ流儀)。
const AISHO_HEART_PATH =
  "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z";

// 性格タイプ (4マスのグリッド)。下部ナビ用 (日本語のみ。未課金・課金後とも3番目)。
function TypesIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4" y="4" width="7" height="7" rx="2" stroke="currentColor" strokeWidth="2" />
      <rect x="13" y="4" width="7" height="7" rx="2" stroke="currentColor" strokeWidth="2" />
      <rect x="4" y="13" width="7" height="7" rx="2" stroke="currentColor" strokeWidth="2" />
      <circle cx="16.5" cy="16.5" r="3.6" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

// 完全版 (宝箱)。押すと完全版の宝箱が開く。未課金の人の下部ナビ用 (日本語のみ)。
function TreasureIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 11V9.5A4.5 4.5 0 0 1 8.5 5h7A4.5 4.5 0 0 1 20 9.5V11"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <rect x="4" y="11" width="16" height="8" rx="1.5" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M12 10v4.2" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function AishoIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d={AISHO_HEART_PATH} transform="translate(9.48 1.32) scale(0.56)" stroke="currentColor" strokeWidth="3.2" strokeLinejoin="round" />
      <path d={AISHO_HEART_PATH} transform="translate(0.52 4.98) scale(0.74)" fill="white" stroke="currentColor" strokeWidth="2.7" strokeLinejoin="round" />
    </svg>
  );
}

// 未診断時に「友達診断」アイコンの右上へ重ねるミニ南京錠バッジ。
//   白フチ付きで下のアイコンと視覚的に分離する。
function LockBadge({ color = "#9BA3B4" }: { color?: string }) {
  return (
    <span
      aria-hidden="true"
      className="absolute -top-1.5 -right-2 flex h-[15px] w-[15px] items-center justify-center rounded-full"
      style={{ background: color, boxShadow: "0 0 0 2px #fff" }}
    >
      <svg width="9" height="9" viewBox="0 0 24 24" fill="none">
        <rect x="5" y="10.5" width="14" height="9.5" rx="2.5" fill="#fff" />
        <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    </span>
  );
}

// 自己診断完了後、まだ友達診断ページを見ていないことを知らせるバッジ。
// 小さい下部ナビでも見落としにくい赤で表示する。
function AttentionBadge({ pulse = false }: { pulse?: boolean }) {
  return (
    <span
      data-notification-badge="true"
      aria-hidden="true"
      className={`absolute -right-2 -top-2 flex h-[18px] w-[18px] items-center justify-center rounded-full text-[12px] font-black leading-none text-white ${pulse ? "animate-slide-pop" : ""}`}
      style={{
        background: "#EF4444",
        boxShadow: "0 0 0 2px #fff, 0 2px 6px rgba(239,68,68,0.35)",
      }}
    >
      !
    </span>
  );
}

// 友達診断タブの真上に出す吹き出し (日本語のみ)。1回目は解析待ちスライドの5枚目
// 「友達診断はここからできるよ！」と同じ色・同じ言葉で、結果ページに着いた人を受け止める。
// 2回目 (「あなたの注意点」の手前) は「友達から見たあなたは？」(2026-12-02〜、lib/tako-bubble-copy.ts)。
// タブ (Link) の中に置くので、吹き出しを押しても友達診断へ進む。出てから数回だけ弾んで止まる。
// 余白: 末尾の全角「！」は字の右に空きがあるので右を詰め、下はしっぽが付く分だけ
// 狭く見えるので少し広げて、見た目の余白を上下左右で揃えている。
// 出るのは着いてから最初の約2.5秒だけ。そのあとは少し伸びてから「!」へ吸い込まれるように
// 縮んで消え、受け取った「!」が小さく弾む (目印が「!」へ引き継がれたことを動きで見せる)。
const ATTENTION_BUBBLE_ENTER_DELAY_MS = 500;
const ATTENTION_BUBBLE_VISIBLE_MS = 2500;
const ATTENTION_BUBBLE_EXIT_MS = 560;

function AttentionBubble({
  text,
  onAbsorbed,
  hold = false,
}: {
  text: string;
  // 吹き出しが「!」に吸い込まれた瞬間に呼ぶ。
  onAbsorbed: () => void;
  // 開発時の撮影用: 吹き出しを出したままにする。
  hold?: boolean;
}) {
  const [phase, setPhase] = useState<"shown" | "leaving" | "gone">("shown");
  useEffect(() => {
    if (hold) return;
    const leaveAt = ATTENTION_BUBBLE_ENTER_DELAY_MS + ATTENTION_BUBBLE_VISIBLE_MS;
    const leave = setTimeout(() => setPhase("leaving"), leaveAt);
    const absorb = setTimeout(onAbsorbed, leaveAt + ATTENTION_BUBBLE_EXIT_MS - 120);
    const remove = setTimeout(() => setPhase("gone"), leaveAt + ATTENTION_BUBBLE_EXIT_MS);
    return () => {
      clearTimeout(leave);
      clearTimeout(absorb);
      clearTimeout(remove);
    };
  }, [onAbsorbed, hold]);
  if (phase === "gone") return null;
  return (
    <span
      aria-hidden="true"
      className="pointer-events-auto absolute bottom-full left-1/2 mb-1.5 -translate-x-1/2"
    >
      <span
        className={`block origin-bottom ${phase === "leaving" ? "nav-bubble-out" : "animate-slide-pop"}`}
        style={
          phase === "leaving"
            ? { animationDuration: `${ATTENTION_BUBBLE_EXIT_MS}ms` }
            : { animationDelay: `${ATTENTION_BUBBLE_ENTER_DELAY_MS}ms` }
        }
      >
        <span
          className="animate-slide-bob relative block whitespace-nowrap rounded-full pb-[10px] pl-[15px] pr-[10px] pt-[9px] text-[13px] font-black leading-none text-white"
          style={{
            background: "#5B5BEF",
            boxShadow: "0 4px 12px rgba(91,91,239,0.38)",
            animationDelay: "1200ms",
            animationDuration: "900ms",
            animationIterationCount: 2,
          }}
        >
          {text}
          <span
            className="absolute left-1/2 top-full -ml-[5px] -mt-[6px] h-2.5 w-2.5 rotate-45"
            style={{ background: "#5B5BEF" }}
          />
        </span>
      </span>
    </span>
  );
}

// タロット占い: 重なったカードと中央の星。タイプ一覧のグリッドと区別しつつ、
// ほかのタブと同じ32px・単色ストロークで揃える。
function TarotCardsIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4.5" y="5" width="11.5" height="15.5" rx="2.2" transform="rotate(-7 4.5 5)" stroke="currentColor" strokeWidth="1.8" />
      <rect x="8" y="3.5" width="11.5" height="16.5" rx="2.2" fill="white" stroke="currentColor" strokeWidth="2" />
      <path d="m13.75 8 .7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8Z" fill="currentColor" />
    </svg>
  );
}

// 運命の設計図 (/unmei): 出生図ホイール (外周円 + アスペクト線の三角 + 天体の点)。
//   他アイコンと同じ viewBox・stroke 流儀。アスペクト線は細め (1.8) で階層をつける。
function NatalWheelIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="2" />
      <path d="M12 3.5 19.36 16.25H4.64L12 3.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="12" cy="3.5" r="1.5" fill="currentColor" />
      <circle cx="19.36" cy="16.25" r="1.5" fill="currentColor" />
      <circle cx="4.64" cy="16.25" r="1.5" fill="currentColor" />
    </svg>
  );
}

// 診断後に表示する「占い師」: 会話バブル + 星のきらめき。
// 出生図を読むだけの「運命」と区別し、対話できることが小さいナビでも伝わる形にする。
function AstrologerIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 5.5h10.5A3.5 3.5 0 0 1 19 9v4a3.5 3.5 0 0 1-3.5 3.5H10l-4.5 3v-3.35A3.5 3.5 0 0 1 2.5 13V9A3.5 3.5 0 0 1 5 5.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="m10.75 7.75.55 1.45 1.45.55-1.45.55-.55 1.45-.55-1.45-1.45-.55 1.45-.55.55-1.45Z"
        fill="currentColor"
      />
      <path d="M17.5 2.5v2M16.5 3.5h2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function BottomNav() {
  const pathname = usePathname() ?? "/";
  const searchParams = useSearchParams();
  // 言語切替つきのローカルプレビューは /dev 配下なので、pathname だけでは
  // 韓国語表示を判定できない。実ページは従来どおり /ko を正とし、開発時だけ
  // locale=ko を補助情報として使う。
  const isKorean =
    pathname.startsWith("/ko") ||
    (process.env.NODE_ENV === "development" &&
      pathname.startsWith("/dev/") &&
      searchParams.get("locale") === "ko");
  const isEnglish = pathname === "/en" || pathname.startsWith("/en/");
  const isIndonesian = pathname === "/id" || pathname.startsWith("/id/");
  const locale = isKorean ? "ko" : isEnglish ? "en" : isIndonesian ? "id" : "ja";
  const navCopy = useNavigationCopy(isKorean ? "ko" : isEnglish ? "en" : isIndonesian ? "id" : "ja").nav;
  const uiText = useNavigationText(isKorean ? "ko" : isEnglish ? "en" : isIndonesian ? "id" : "ja", "BottomNav");
  const paywallVersion = accessPaywallVersionForLocale(
    isKorean ? "ko" : isEnglish ? "en" : isIndonesian ? "id" : "ja",
  );
  const localePrefix = isKorean
    ? "/ko"
    : isEnglish
      ? "/en"
      : isIndonesian
        ? "/id"
        : "";
  const isKoreanResult = pathname.startsWith("/ko/me/");
  const isEnglishResult = pathname.startsWith("/en/me/");
  const isIndonesianResult = pathname.startsWith("/id/me/");
  const isTakoAttentionPreview =
    process.env.NODE_ENV === "development" &&
    pathname === "/dev/tako-attention-preview";
  // 友達診断タブの吹き出しの文言は、1回目と2回目以降で変える (lib/tako-bubble-copy.ts)。
  // 開発中だけ ?bubbleCopy=here|seen で文言を固定し、?bubbleHold=1 で出したままにできる。
  const requestedBubbleCopy = searchParams.get("bubbleCopy");
  const bubbleCopyOverride: TakoBubbleCopy | null =
    process.env.NODE_ENV === "development" && isTakoBubbleCopy(requestedBubbleCopy)
      ? requestedBubbleCopy
      : null;
  const holdTakoBubble =
    process.env.NODE_ENV === "development" && searchParams.get("bubbleHold") === "1";
  const isAstrologerPreview =
    process.env.NODE_ENV === "development" &&
    pathname === "/dev/hoshiyomi-preview";
  const isPaidNavigationPreview =
    process.env.NODE_ENV === "development" &&
    pathname === "/tarot/dev-preview";
  const isCoursePaywallPreview =
    process.env.NODE_ENV === "development" &&
    pathname === "/dev/bottom-nav-paywall-preview";
  // トリセツ(2)=/me/[token]、友達診断(4)=/tako/[token] を localStorage の
  // owner_token から解決。無ければトリセツ=/diagnosis、友達診断=/tako (未診断ガード)。
  const [torisetsuUrl, setTorisetsuUrl] = useState(() =>
    `${localePrefix}/diagnosis`,
  );
  const [takoUrl, setTakoUrl] = useState(() =>
    `${localePrefix}/tako`,
  );
  // owner token は診断の保存完了後にだけ発行される。SSR / hydration 前も未確認として
  // false に倒し、未診断ユーザーへナビが一瞬表示されることも防ぐ。
  const [hasToken, setHasToken] = useState(false);
  const [diagnosisLockTarget, setDiagnosisLockTarget] =
    useState<DiagnosisLockTarget | null>(null);
  const [courseLockTarget, setCourseLockTarget] =
    useState<CourseLockTarget | null>(null);
  const [coursePaywallSource, setCoursePaywallSource] = useState<string | null>(
    null,
  );
  const [ownerToken, setOwnerToken] = useState<string | null>(null);
  const [showTakoAttention, setShowTakoAttention] = useState(false);
  // 結果ページを開いている間に友達の新しい回答が届き、赤い印を付け直したあと (2026-12-03)。
  // 吹き出しを「友達の回答が届きました！」にし、友達診断への入口の印を nav_new_answer にする。
  const [takoNewAnswer, setTakoNewAnswer] = useState(false);
  // 吹き出しが消えた瞬間に、友達診断タブの「!」を1回弾ませる。
  // 何回目に吸い込まれたか。回ごとに「!」を弾ませ直すため、真偽値ではなく回数で持つ。
  const [takoBubbleAbsorbed, setTakoBubbleAbsorbed] = useState(0);
  const markTakoBubbleAbsorbed = useCallback(() => setTakoBubbleAbsorbed((n) => n + 1), []);
  // 吹き出しを出し直した回数。/me を「あなたの注意点」まで読み進めたときに1つ増え、
  // 吹き出しを作り直して最初から (出る → 約2.5秒 → 吸い込まれる) もう一度見せる。
  const [takoBubbleRound, setTakoBubbleRound] = useState(0);
  useEffect(() => {
    const replay = () => setTakoBubbleRound((n) => n + 1);
    window.addEventListener(TAKO_BUBBLE_REPLAY_EVENT, replay);
    return () => window.removeEventListener(TAKO_BUBBLE_REPLAY_EVENT, replay);
  }, []);
  // 未診断者への「自己診断」誘いバッジ (評価送信後ページで付与 / 2026-08-04)。
  const [showMeAttention, setShowMeAttention] = useState(false);
  const navHidden = HIDE_ON_PREFIXES.some((p) => pathname.startsWith(p));
  // 回答を送り終えた友達 (日本語の /evaluate/sent) には、自己診断の前でもナビを出す
  // (2026-12-01 見本)。2026-09-20 に「診断前はナビを出さない」にしたとき、この画面の
  // 「自己診断」の赤バッジ (MeAttentionOnGuide) も一緒に見えなくなっていた。
  const isGuestNavPage = locale === "ja" && pathname.startsWith("/evaluate/sent/");
  // ナビ自体を検証する開発用ページは、診断データがなくても表示できるようにする。
  const isBottomNavPreview =
    process.env.NODE_ENV === "development" &&
    (isTakoAttentionPreview ||
      isAstrologerPreview ||
      isPaidNavigationPreview ||
      isCoursePaywallPreview);
  // 常設ナビは全ページで表示されるため、リンク先を自動取得すると1表示あたりの
  // Edge Requestsが大きく増える。遷移自体はNext Linkのまま、取得はタップ時に行う。
  const navigationPrefetch = false;
  // ★ステール対策 (バグ①): BottomNav はルートレイアウト常駐で再マウントされないため、
  //   診断完了→/me のクライアント遷移で token が保存されても初回読みのままだと
  //   古い誘導URLに固定される。usePathname() を依存に入れ「遷移のたびに再読込」して
  //   最新 token を反映する。token 消失 (端末クリア等) 時はフォールバックへ戻す。
  //   localStorage は SSR 時に無いため初期化子ではなく effect で読む (set-state-in-effect
  //   は外部ストレージ→state 同期の正当なケース)。
  useEffect(() => {
    const evaluate = () => {
      let token: string | null = null;
      let attentionPending = false;
      let newAnswer = false;
      let mePending = false;
      try {
        token = localStorage.getItem("torisetsu_owner_token");
        const pendingToken = localStorage.getItem(TAKO_ATTENTION_PENDING_KEY);
        const ownerTakoPath = token
          ? `${localePrefix}/tako/${token}`
          : null;

        if (token && pathname === ownerTakoPath) {
          // 到達計測と未確認解除は /tako ページ内の TakoViewTracker が担う。
          // ここでは遷移直後にバッジを描画しないための表示判定だけを行う。
          attentionPending = false;
        } else {
          attentionPending = Boolean(
            token && pendingToken === token && !navHidden,
          );
          newAnswer =
            attentionPending &&
            localStorage.getItem(TAKO_ATTENTION_NEW_ANSWER_KEY) === token;
        }

        // 運命(占星術)タブの赤バッジは 2026-11-19 に廃止 (赤バッジは友達診断だけ)。

        // 「自己診断」誘いバッジ: 評価送信後ページ (MeAttentionOnGuide) が付与した
        // pending を未診断の間だけ表示する。診断済みになった / 目的地 (/diagnosis) に
        // 到達したら役目を終えるので消す。日本語・韓国語の両方で表示する。
        if (localStorage.getItem(ME_ATTENTION_PENDING_KEY) === "1") {
          if (
            token ||
            pathname.startsWith("/diagnosis") ||
            pathname.startsWith("/ko/diagnosis") ||
            pathname.startsWith("/en/diagnosis")
            || pathname.startsWith("/id/diagnosis")
          ) {
            localStorage.removeItem(ME_ATTENTION_PENDING_KEY);
          } else {
            mePending = !navHidden;
          }
        }
      } catch {
        // localStorage 不可環境: token=null 扱い (フォールバックのまま)。
      }
      setTorisetsuUrl(
        token
          ? `${localePrefix}/me/${token}`
          : `${localePrefix}/diagnosis`,
      );
      setTakoUrl(
        token
          ? withTakoEntry(
              `${localePrefix}/tako/${token}`,
              newAnswer ? "nav_new_answer" : "nav",
            )
          : `${localePrefix}/tako`,
      );
      setHasToken(Boolean(token));
      setOwnerToken(token);
      setShowTakoAttention(attentionPending);
      setTakoNewAnswer(newAnswer);
      setShowMeAttention(mePending);
    };
    evaluate();
    // /me/[token] は loading.tsx が先にコミットされるため、pathname 変化時点の
    // 評価は付与 (TakoAttentionOnResult) より前に走る。付与側が発火する通知を
    // 拾って同一ページ内で再評価し、「/me 滞在中にバッジが出ない」を防ぐ。
    // 自己診断の誘いバッジ (MeAttentionOnGuide) も同じレースがあるため同様に拾う。
    window.addEventListener(TAKO_ATTENTION_GRANTED_EVENT, evaluate);
    window.addEventListener(ME_ATTENTION_GRANTED_EVENT, evaluate);
    return () => {
      window.removeEventListener(TAKO_ATTENTION_GRANTED_EVENT, evaluate);
      window.removeEventListener(ME_ATTENTION_GRANTED_EVENT, evaluate);
    };
  }, [locale, localePrefix, navHidden, pathname]);

  // 有料コースのサーバーガードから戻ったときも、ナビの鍵をタップした
  // ときと同じ課金カードを開く。再読み込みで開き続けないよう hash は即座に除去。
  useEffect(() => {
    const openGuardedCoursePaywall = () => {
      const target: CourseLockTarget | null =
        window.location.hash === UNMEI_PAYWALL_HASH
          ? "unmei"
          : window.location.hash === TAROT_PAYWALL_HASH
            ? "tarot"
            : null;
      if (!target) return;
      setDiagnosisLockTarget(null);
      setCoursePaywallSource(DIRECT_PAYWALL_SOURCE);
      setCourseLockTarget(target);
      window.history.replaceState(
        window.history.state,
        "",
        `${window.location.pathname}${window.location.search}`,
      );
    };

    openGuardedCoursePaywall();
    window.addEventListener("hashchange", openGuardedCoursePaywall);
    return () =>
      window.removeEventListener("hashchange", openGuardedCoursePaywall);
  }, [pathname]);

  // Footer と同じリクエストを共有し、同一ページ内の重複通信を避ける。
  const resolvedCourseAccess = useCourseNavigationAccess(
    navHidden || isCoursePaywallPreview ? null : ownerToken,
  );
  // 権限が未確定の間は安全側のロック表示に固定する。
  // 未購入ユーザーに Alice・運命が一瞬だけ解放済みで見えるフラッシュを防ぐ。
  const hasUnmeiNavigationAccess =
    !isCoursePaywallPreview &&
    (isPaidNavigationPreview || (resolvedCourseAccess?.unmei ?? false));
  const hasAliceNavigationAccess =
    !isCoursePaywallPreview &&
    (isPaidNavigationPreview || (resolvedCourseAccess?.astrologer ?? false));
  const hasPaidAccess = resolvedCourseAccess?.paid ?? false;
  // タロットは常時表示し、権限のない間は鍵付きにする。
  const hasTarotNavigationAccess =
    isPaidNavigationPreview || (resolvedCourseAccess?.tarot ?? false);

  // 鍵付きコースの課金カードを開く (下部ナビの鍵タブ / Alice ページの切り替えで共通)。
  const openCoursePaywall = useCallback(
    (courseTarget: CourseLockTarget, source: string) => {
      if (!isCoursePaywallPreview) {
        track("paywall_scroll_clicked", {
          ownerToken,
          metadata: {
            source,
            page: trackingPageFromPathname(pathname),
            surface: courseTarget,
            destination: courseTarget,
            paywall_version: paywallVersion,
          },
        });
      }
      setDiagnosisLockTarget(null);
      setCoursePaywallSource(source);
      setCourseLockTarget(courseTarget);
    },
    [isCoursePaywallPreview, ownerToken, pathname, paywallVersion],
  );

  // Alice ページ上部の切り替え (FortuneSwitcher) で未購入の占星術・タロットを
  // 選んだとき、鍵タブと同じく診断案内 / 課金カードをその場で開く。
  useEffect(() => {
    const onRequest = (event: Event) => {
      const { target, source } = (event as CustomEvent<FortuneLockRequestDetail>)
        .detail;
      if (!hasToken) {
        setCourseLockTarget(null);
        setCoursePaywallSource(null);
        setDiagnosisLockTarget(target);
        return;
      }
      void preloadPaywall(locale).catch(() => {});
      openCoursePaywall(target, source);
    };
    window.addEventListener(FORTUNE_LOCK_REQUEST_EVENT, onRequest);
    return () =>
      window.removeEventListener(FORTUNE_LOCK_REQUEST_EVENT, onRequest);
  }, [hasToken, locale, openCoursePaywall]);

  // 2026-11-14の決定で、課金カード離脱時のLINE登録ポップを廃止 (購入前のLINE導線削除)。
  const closeCoursePaywall = useCallback(() => {
    setCourseLockTarget(null);
    setCoursePaywallSource(null);
  }, []);

  // 現在地判定込みのタブ定義。pathname / 動的URL が変わった時だけ再計算 (常駐再レンダ軽量化)。
  // ※ useMemo は hook なので early return より前に呼ぶ (rules-of-hooks 遵守)。
  const items: {
    key: string;
    label: string;
    href: string;
    active: boolean;
    Icon: () => ReactElement;
    locked?: boolean;
    disabled?: boolean;
  }[] = useMemo(
    () =>
      isKorean
        ? [
            // 日本版と同じ5タブ構成。表示文言と遷移先だけ韓国向けにする。
            { key: "me", label: navCopy.me, href: torisetsuUrl, active: isKoreanResult, Icon: ClipboardIcon },
            {
              key: "friend",
              label: navCopy.friend,
              href: isTakoAttentionPreview
                ? "/ko/tako/preview?previewLocked=1&friends=0"
                : takoUrl,
              active:
                pathname.startsWith("/ko/friend") ||
                pathname.startsWith("/ko/tako"),
              Icon: UsersIcon,
              locked:
                !hasToken &&
                !isTakoAttentionPreview &&
                !isPaidNavigationPreview,
            },
            {
              key: "astrologer",
              label: navCopy.astrologer,
              href: isAstrologerPreview
                ? "/dev/hoshiyomi-preview?locale=ko"
                : "/ko/hoshiyomi",
              active:
                pathname.startsWith("/ko/hoshiyomi") ||
                pathname === "/dev/hoshiyomi-preview",
              Icon: AstrologerIcon,
              locked:
                (!hasToken && !isPaidNavigationPreview) ||
                !hasAliceNavigationAccess,
            },
            {
              key: "unmei",
              label: navCopy.unmei,
              href: "/ko/unmei",
              active: pathname.startsWith("/ko/unmei"),
              Icon: NatalWheelIcon,
              locked:
                (!hasToken && !isPaidNavigationPreview) ||
                !hasUnmeiNavigationAccess,
            },
            {
              key: "tarot",
              label: navCopy.tarot,
              href: "/ko/tarot",
              active: pathname.startsWith("/ko/tarot"),
              Icon: TarotCardsIcon,
              locked:
                (!hasToken && !isPaidNavigationPreview) ||
                !hasTarotNavigationAccess,
            },
          ]
        : isEnglish
          ? [
              {
                key: "me",
                label: navCopy.me,
                href: torisetsuUrl,
                active: isEnglishResult,
                Icon: ClipboardIcon,
              },
              {
                key: "friend",
                label: navCopy.friend,
                href: isTakoAttentionPreview
                  ? "/en/tako/preview?previewLocked=1&friends=0"
                  : takoUrl,
                active:
                  pathname.startsWith("/en/friend") ||
                  pathname.startsWith("/en/tako"),
                Icon: UsersIcon,
                locked:
                  !hasToken &&
                  !isTakoAttentionPreview &&
                  !isPaidNavigationPreview,
              },
              {
                key: "astrologer",
                label: navCopy.astrologer,
                href: isAstrologerPreview
                  ? "/dev/hoshiyomi-preview?locale=en"
                  : "/en/hoshiyomi",
                active:
                  pathname.startsWith("/en/hoshiyomi") ||
                  pathname === "/dev/hoshiyomi-preview",
                Icon: AstrologerIcon,
                locked:
                  (!hasToken && !isPaidNavigationPreview) ||
                  !hasAliceNavigationAccess,
              },
              {
                key: "unmei",
                label: navCopy.unmei,
                href: "/en/unmei",
                active: pathname.startsWith("/en/unmei"),
                Icon: NatalWheelIcon,
                locked:
                  (!hasToken && !isPaidNavigationPreview) ||
                  !hasUnmeiNavigationAccess,
              },
              {
                key: "tarot",
                label: navCopy.tarot,
                href: "/en/tarot",
                active: pathname.startsWith("/en/tarot"),
                Icon: TarotCardsIcon,
                locked:
                  (!hasToken && !isPaidNavigationPreview) ||
                  !hasTarotNavigationAccess,
              },
            ]
          : isIndonesian
            ? [
                {
                  key: "me",
                  label: navCopy.me,
                  href: torisetsuUrl,
                  active: isIndonesianResult,
                  Icon: ClipboardIcon,
                },
                {
                  key: "friend",
                  label: navCopy.friend,
                  href: takoUrl,
                  active:
                    pathname.startsWith("/id/friend") ||
                    pathname.startsWith("/id/tako"),
                  Icon: UsersIcon,
                  locked: !hasToken && !isPaidNavigationPreview,
                },
                {
                  key: "astrologer",
                  label: navCopy.astrologer,
                  href: "/id/hoshiyomi",
                  active: pathname.startsWith("/id/hoshiyomi"),
                  Icon: AstrologerIcon,
                  locked:
                    (!hasToken && !isPaidNavigationPreview) ||
                    !hasAliceNavigationAccess,
                },
                {
                  key: "unmei",
                  label: navCopy.unmei,
                  href: "/id/unmei",
                  active: pathname.startsWith("/id/unmei"),
                  Icon: NatalWheelIcon,
                  locked:
                    (!hasToken && !isPaidNavigationPreview) ||
                    !hasUnmeiNavigationAccess,
                },
                {
                  key: "tarot",
                  label: navCopy.tarot,
                  href: "/id/tarot",
                  active: pathname.startsWith("/id/tarot"),
                  Icon: TarotCardsIcon,
                  locked:
                    (!hasToken && !isPaidNavigationPreview) ||
                    !hasTarotNavigationAccess,
                },
              ]
            : [
            { key: "me", label: navCopy.me, href: torisetsuUrl, active: pathname.startsWith("/me"), Icon: ClipboardIcon },
            // 未診断時はロック表示: 遷移せずポップアップ (TakoLockModal) で解放条件を伝える。
            {
              key: "friend",
              label: navCopy.friend,
              href: isTakoAttentionPreview
                ? "/tako/preview?previewLocked=1&friends=0"
                : takoUrl,
              active: pathname.startsWith("/tako"),
              Icon: UsersIcon,
              locked:
                !hasToken &&
                !isTakoAttentionPreview &&
                !isPaidNavigationPreview,
            },
            // Alice。占星術は Alice ページ上部の切り替え (FortuneSwitcher) から選ぶので、
            // 占星術を見ている間も Alice を選択中にする (2026-11-19 指示)。
            // タロットも専用タブをやめて Alice にまとめ、タロットを見ている間も Alice を選択中にする
            // (2026-11-25 指示。11/26 から課金後は 自己診断・友達診断・性格タイプ・Alice・相性診断 の5タブ)。
            // 未課金は従来どおり鍵を出し、タップで課金カードを開く。
            {
              key: "astrologer",
              label: navCopy.astrologer,
              href: isAstrologerPreview
                ? "/dev/hoshiyomi-preview"
                : "/hoshiyomi",
              active:
                pathname.startsWith("/hoshiyomi") ||
                pathname.startsWith("/unmei") ||
                pathname.startsWith("/tarot") ||
                pathname === "/dev/hoshiyomi-preview",
              Icon: AstrologerIcon,
              locked:
                (!hasToken && !isPaidNavigationPreview) ||
                !hasAliceNavigationAccess,
            },
            // 相性。未課金 (完全版未購入) は鍵を出し、タップで課金カードを開く
            // (2026-11-19 指示)。権限の確認中は安全側の鍵表示。
            {
              key: "aisho",
              label: navCopy.aisho ?? "相性診断",
              href: "/aisho",
              active: pathname.startsWith("/aisho"),
              Icon: AishoIcon,
              locked:
                !isPaidNavigationPreview && (!hasToken || !hasPaidAccess),
            },
          ],
    [
      navCopy,
      hasToken,
      hasAliceNavigationAccess,
      hasPaidAccess,
      hasTarotNavigationAccess,
      hasUnmeiNavigationAccess,
      isAstrologerPreview,
      isPaidNavigationPreview,
      isEnglish,
      isEnglishResult,
      isIndonesian,
      isIndonesianResult,
      isKorean,
      isKoreanResult,
      isTakoAttentionPreview,
      pathname,
      takoUrl,
      torisetsuUrl,
    ],
  );

  // 未課金の人 (日本語) には、鍵付きの Alice・タロットの代わりに
  // 性格タイプ・完全版を出す (2026-11-25 指示)。
  // 4番目に鍵付きの相性診断を戻し、完全版は右端にした (2026-11-26 指示。相性診断は完全版と同じ薄いグレーで、押すと宝箱を開く)。
  // 権限の確認中は、大多数を占める未課金の並びにしておく (鍵を一瞬見せない)。
  // 開発時だけ: 課金済みの確認用アカウントでも未課金の並びを見られるようにする。
  // どのページでも ?nav=unpaid を付けると、タブを閉じるまで未課金の並びになる (?nav=paid で戻す)。
  const [devForceUnpaid, setDevForceUnpaid] = useState(false);
  const devNavParam = searchParams.get("nav");
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    const sync = () => {
      try {
        if (devNavParam === "unpaid") sessionStorage.setItem("dev_nav_unpaid", "1");
        if (devNavParam === "paid") sessionStorage.removeItem("dev_nav_unpaid");
        setDevForceUnpaid(sessionStorage.getItem("dev_nav_unpaid") === "1");
      } catch {
        // noop
      }
    };
    sync();
  }, [devNavParam]);
  const showUnpaidTabs =
    locale === "ja" &&
    (!hasPaidAccess || devForceUnpaid) &&
    !isPaidNavigationPreview &&
    !isCoursePaywallPreview;
  // 課金後 (日本語) も、未課金と同じ3番目に性格タイプを出して5タブにする
  // (2026-11-26 指示。自己診断・友達診断・性格タイプ・Alice・相性診断)。
  const navItems: typeof items = useMemo(() => {
    if (locale !== "ja") return items;
    const typesItem = {
      key: "types",
      label: navCopy.types ?? "性格タイプ",
      href: "/types",
      active:
        pathname.startsWith("/types") || pathname.startsWith("/preview/"),
      Icon: TypesIcon,
    };
    if (!showUnpaidTabs) {
      return [...items.slice(0, 2), typesItem, ...items.slice(2)];
    }
    return [
      ...items.slice(0, 2),
      typesItem,
      // 確認用に未課金の並びを出している課金済みアカウントでも、鍵付きで見せる。
      ...items
        .filter((it) => it.key === "aisho")
        .map((it) => ({ ...it, locked: true })),
      {
        key: "full",
        label: navCopy.full ?? "完全版",
        href: torisetsuUrl,
        active: false,
        Icon: TreasureIcon,
      },
    ];
  }, [items, locale, navCopy, pathname, showUnpaidTabs, torisetsuUrl]);

  // フロー系ページに加え、自己診断が完了していない間はナビを描画しない。
  // 診断案内 / 課金カード。ナビを描画しない状態 (未診断など) でも、
  // Alice ページの切り替え (FortuneSwitcher) から開けるよう常にマウントする。
  const overlays = (
    <>
      <TakoLockPopover
        isOpen={diagnosisLockTarget !== null}
        onClose={() => setDiagnosisLockTarget(null)}
        locale={isKorean ? "ko" : isEnglish ? "en" : isIndonesian ? "id" : "ja"}
        target={diagnosisLockTarget ?? "friend"}
      />
      {courseLockTarget ? (
        <PaywallOverlay
          ownerToken={ownerToken ?? undefined}
          // 結果ページ外の共通ナビにはキャラ画像がないため、画像を明示しないと
          // PCでも max-w-[460px] のモバイル向け単一カラムになる。スマホでは画像が
          // hidden のまま、md 以上だけ既存の横長2カラム表示へ切り替える。
          imageSrc={
            courseLockTarget === "hoshiyomi" ||
            courseLockTarget === "aisho" ||
            courseLockTarget === "full"
              ? FULL_ACCESS_PAYWALL_IMAGE
              : FORTUNE_PAYWALL_IMAGE
          }
          imageAlt=""
          locale={isKorean ? "ko" : isEnglish ? "en" : isIndonesian ? "id" : "ja"}
          returnTo={
            courseLockTarget === "tarot" || courseLockTarget === "full"
              ? "me"
              : courseLockTarget
          }
          ctaSource={
            coursePaywallSource ?? `nav_locked_${courseLockTarget}`
          }
          products={
            isKorean
              ? TAROT_COURSE_PRODUCTS
              : courseLockTarget === "hoshiyomi"
              ? ALICE_COURSE_PRODUCTS
              : courseLockTarget === "aisho"
                ? AISHO_COURSE_PRODUCTS
              : courseLockTarget === "tarot"
                ? TAROT_COURSE_PRODUCTS
              : courseLockTarget === "full"
                ? FULL_COURSE_PRODUCTS
                : UNMEI_COURSE_PRODUCTS
          }
          defaultProduct={
            !isKorean && courseLockTarget === "unmei"
              ? "premium_bundle"
              : "full_access"
          }
          heading={
            courseLockTarget === "hoshiyomi"
              ? isKorean
                ? undefined
                : uiText("Aliceを試す・本格相談を選ぶ")
              : undefined
          }
          previewMode={isCoursePaywallPreview}
          // 未課金の人が鍵付きの Alice・相性・タロットを押したときは宝箱にする (2026-11-20 指示)。
          // 友達診断ページ上で押したときも同じく宝箱にする (2026-11-25 指示)。
          // 未課金の人の「完全版」タブも宝箱にする (2026-11-25 指示)。
          treasureEntry={
            (((courseLockTarget === "hoshiyomi" ||
              courseLockTarget === "aisho" ||
              courseLockTarget === "tarot") &&
              (coursePaywallSource ?? "").startsWith("nav_locked_")) ||
              (courseLockTarget === "full" &&
                coursePaywallSource === NAV_FULL_ACCESS_SOURCE)) &&
            resolvedCourseAccess?.paid === false
          }
          onClose={closeCoursePaywall}
        />
      ) : null}
    </>
  );

  if (navHidden || (!hasToken && !isBottomNavPreview && !isGuestNavPage)) {
    return overlays;
  }

  return (
    <nav
      data-bottom-nav
      aria-label={
        uiText("グローバルナビゲーション")
      }
      className="fixed inset-x-0 bottom-0 z-40 bg-white print:hidden"
      style={{
        borderTop: "0.5px solid rgba(42,58,92,0.14)",
        boxShadow: "0 -2px 10px rgba(42,58,92,0.06)",
        // iOS ホームインジケーター用の余白。ただし内蔵ブラウザ (Google アプリ等) では
        // safe-area がそのまま白い帯=スキマに見えるため、一定量詰める (最低クリアランスは確保)。
        // env=0 の環境 (Android 等) は影響なし。
        paddingBottom: NAV_SAFE_AREA_PADDING,
      }}
    >
      {/* スマホでは全幅を均等5分割 (左右の死に余白を作らない 2026-07-26 指示)。
          PC はアプリ風に max-w-[480px] で中央寄せ。 */}
      <div
        className={`mx-auto grid max-w-[480px] ${
          navItems.length === 4
            ? "grid-cols-4"
            : navItems.length === 5
              ? "grid-cols-5"
              : "grid-cols-6"
        }`}
      >
        {navItems.map((it) => {
          const { Icon } = it;
          // 友達診断のバッジ・吹き出しは課金後は出さない (2026-11-19 指示)。
          const hasAttention =
            (it.key === "friend" &&
              (isTakoAttentionPreview ||
                (showTakoAttention && !hasPaidAccess))) ||
            (it.key === "me" && showMeAttention);
          if (it.disabled) {
            return (
              <button
                key={it.key}
                type="button"
                disabled
                aria-label={`${it.label}${
                  uiText(" (準備中)")
                }`}
                className="relative flex flex-col items-center justify-center gap-1 py-2 select-none"
                style={{ color: LOCKED }}
              >
                <span className="relative">
                  <Icon />
                  <LockBadge />
                </span>
                <span className="text-[11px] font-bold leading-none">
                  {it.label}
                </span>
              </button>
            );
          }
          // 完全版タブ: ページ移動はせず、その場で完全版の宝箱を開く。
          // ほかの鍵付きタブと同じ薄いグレーにし、鍵の印もグレーにする (2026-11-25 指示。紺色から戻した)。
          if (it.key === "full") {
            const preload = () => void preloadPaywall(locale).catch(() => {});
            return (
              <button
                key={it.key}
                type="button"
                aria-label={`${it.label}${uiText("（ロック中）")}`}
                onPointerEnter={preload}
                onFocus={preload}
                onTouchStart={preload}
                onClick={() => {
                  // 診断前 (回答を送り終えた友達) は買う結果がまだ無いので、自己診断の案内を出す。
                  if (!hasToken && !isCoursePaywallPreview) {
                    setCourseLockTarget(null);
                    setCoursePaywallSource(null);
                    setDiagnosisLockTarget("full");
                    return;
                  }
                  openCoursePaywall("full", NAV_FULL_ACCESS_SOURCE);
                }}
                className="relative flex flex-col items-center justify-center gap-1 py-2 select-none touch-manipulation transition-transform duration-100 active:scale-90 active:opacity-70"
                style={{ color: LOCKED }}
              >
                <span className="relative">
                  <Icon />
                  <LockBadge />
                </span>
                <span className="text-[11px] font-bold leading-none">
                  {it.label}
                </span>
              </button>
            );
          }
          if (it.locked) {
            const diagnosisTarget: DiagnosisLockTarget =
              it.key === "unmei"
                ? "unmei"
                : it.key === "tarot"
                  ? "tarot"
                : it.key === "astrologer"
                  ? "astrologer"
                : it.key === "aisho"
                  ? "aisho"
                  : "friend";
            const courseTarget: CourseLockTarget | null =
              it.key === "unmei"
                ? "unmei"
                : it.key === "tarot"
                  ? "tarot"
                : it.key === "astrologer"
                  ? "hoshiyomi"
                : it.key === "aisho"
                  ? "aisho"
                  : null;
            return (
              <button
                key={it.key}
                type="button"
                aria-label={`${it.label}${
                  uiText("（ロック中）")
                }`}
                onPointerEnter={() => { if (hasToken || isCoursePaywallPreview) void preloadPaywall(locale).catch(() => {}); }}
                onFocus={() => { if (hasToken || isCoursePaywallPreview) void preloadPaywall(locale).catch(() => {}); }}
                onTouchStart={() => { if (hasToken || isCoursePaywallPreview) void preloadPaywall(locale).catch(() => {}); }}
                onClick={() => {
                  if (!hasToken && !isCoursePaywallPreview) {
                    setCourseLockTarget(null);
                    setCoursePaywallSource(null);
                    setDiagnosisLockTarget(diagnosisTarget);
                  } else if (courseTarget) {
                    openCoursePaywall(courseTarget, `nav_locked_${courseTarget}`);
                  } else {
                    setCourseLockTarget(null);
                    setCoursePaywallSource(null);
                    setDiagnosisLockTarget("friend");
                  }
                }}
                className="relative flex flex-col items-center justify-center gap-1 py-2 select-none touch-manipulation transition-transform duration-100 active:scale-90 active:opacity-70"
                style={{ color: LOCKED }}
              >
                <span className="relative">
                  <Icon />
                  <LockBadge />
                </span>
                <span className="text-[11px] font-bold leading-none">
                  {it.label}
                </span>
              </button>
            );
          }
          // バッジ付きタブのタップ処理。
          //   - me (自己診断の誘い / 未診断=ownerToken 無し): pending を消して1回きりにし、
          //     既存の評価者→診断KPI (friend_to_diagnosis_clicked) に source 違いで載せる
          //     (新イベント名は events テーブルの RLS 変更が要るため増やさない)。
          //   - friend: 記録しない (バッジの表示・タップの計測は 2026-11-24 に廃止)。
          const handleAttentionClick = !hasAttention
            ? undefined
            : it.key === "me"
              ? () => {
                  try {
                    localStorage.removeItem(ME_ATTENTION_PENDING_KEY);
                  } catch {
                    // noop
                  }
                  setShowMeAttention(false);
                  track("friend_to_diagnosis_clicked", {
                    metadata: { source: "nav_badge", destination: it.href },
                  });
                }
              : undefined;
          return (
            <Link
              key={it.key}
              href={it.href}
              prefetch={navigationPrefetch}
              aria-current={it.active ? "page" : undefined}
              aria-label={
                hasAttention
                  ? isKorean
                    ? `${it.label} (확인하지 않은 알림 있음)`
                    : isEnglish
                      ? `${it.label} (New notification)`
                      : isIndonesian
                        ? `${it.label} (Ada pemberitahuan baru)`
                      : `${it.label}（未確認のお知らせあり）`
                  : undefined
              }
              onClick={handleAttentionClick}
              // touch-manipulation: モバイルのタップ遅延を排除。
              // active:scale/opacity: 押下を即時に視覚反応させ「無反応」感を消す。
              className="relative flex flex-col items-center justify-center gap-1 py-2 select-none touch-manipulation transition-transform duration-100 active:scale-90 active:opacity-70"
              style={{ color: ACTIVE }}
            >
              {it.active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0"
                  style={{
                    background: ACTIVE_BG,
                    bottom: `calc(-1 * ${NAV_SAFE_AREA_PADDING})`,
                  }}
                />
              )}
              <span className="relative">
                <Icon />
                {hasAttention ? (
                  <AttentionBadge
                    key={it.key === "friend" ? takoBubbleAbsorbed : 0}
                    pulse={it.key === "friend" && takoBubbleAbsorbed > 0}
                  />
                ) : null}
              </span>
              {hasAttention && it.key === "friend" && locale === "ja" ? (
                <AttentionBubble
                  key={takoBubbleRound}
                  text={
                    TAKO_BUBBLE_COPY_TEXT[
                      bubbleCopyOverride ??
                        (takoNewAnswer
                          ? "arrived"
                          : takoBubbleCopyForRound(takoBubbleRound))
                    ]
                  }
                  onAbsorbed={markTakoBubbleAbsorbed}
                  hold={holdTakoBubble}
                />
              ) : null}
              <span className="relative text-[11px] font-bold leading-none">
                {it.label}
              </span>
            </Link>
          );
        })}
      </div>
      {overlays}
    </nav>
  );
}
