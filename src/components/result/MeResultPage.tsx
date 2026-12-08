import { wallpaperGiftPropsFor } from "@/lib/wallpaper-gift";
import { XTrack } from "@/components/XTrack";
import { X_DIAGNOSIS_COMPLETE_EVENT_IDS } from "@/lib/xPixel";
// プレミアム化 v3 Day 9: 個人の永続アクセス点 (/me/[token])
// Phase 1.5-α Day 10: Koi キャラ風 + Brand v2 に再構成
// Phase 1.5-α Day 11: 自己診断 7 章レポート (全無料) に拡張、¥500 訴求カード削除、
//                     友達評価カードをギャップ誘導文言に置換
//
// 設計判断 (なぜ Server Component か):
//   - SEO 対応 (OGP は別途、本ページは noindex で漏洩リスク抑制)
//   - 初回 paint で全コンテンツ揃う方が UX 良好
//   - DB 直接アクセスで API ラッパー不要 → コード量削減
//
// token = users.owner_token (nanoid 22 文字、既存)
// 旧 /result/[ownerToken] と互換性のある token を再利用 (Day 1 設計判断)
//
// 認可モデル:
//   - 読み取り = token のみで誰でも可 (友達シェア前提)
//
// Day 11 でのスコープ (確定設計):
//   - 軸1 (このページ) = 自己診断 7 章レポート、全部無料、集客・バイラル用途
//   - 軸2 (別ページ、Day 12 予定) = 友達評価とのギャップで ¥500 課金
//   - そのためこのページから ¥500 訴求カードは削除 (課金処理本体は触らない)
//   - 友達評価カードは「ギャップを見よう」誘導文言に置換 (バイラル動機)

import path from "node:path";
import Link from "next/link";
import type { CSSProperties } from "react";
import { resolveSiteUrl } from "@/lib/site-url";
// 画像の存在チェックはビルド時生成のマニフェストで行う (scripts/generate-image-manifest.mjs)。
// ランタイム fs.existsSync だとトレーサーが public/ 全体を Function に同梱して
// Vercel の 250MB 上限を超えるため、fs は使わない。
import characterImages from "@/generated/character-images.json";
import { SmoothImage } from "@/components/ui/SmoothImage";
import { notFound, redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase-server";
import { getSession } from "@/lib/session";
import {
  classifySixteenType,
  sixteenTypes,
} from "@/lib/sixteen-types";
import { selfResultContent } from "@/lib/self-result-content";
// 32タイプ本文 (フラグ on 時のみ・本文だけ32化。型名/画像は16のまま)
import { isThirtyTwoEnabled } from "@/lib/feature-flags";
import {
  classifyThirtyTwoType,
  selfContentFor,
  thirtyTwoAnimal,
  thirtyTwoEssence,
  thirtyTwoImagePath,
  thirtyTwoOneLiner,
  thirtyTwoGroup,
  baseIdOf,
  nAxisOf,
  type ThirtyTwoTypeId,
} from "@/lib/thirty-two-types";
import { ResultHero } from "@/components/result/ResultHero";
import {
  heroColorsForGroup,
  resultActionColorsForGroup,
} from "@/lib/hero-colors";
import {
  preferCutImage,
  preferFaceImage,
  versionCharacterAssetPath,
} from "@/lib/character-image";
import { DeepDiveSections } from "@/components/result/DeepDiveSections";
import { resolveDeepDiveSections } from "@/lib/deep-dive-resolve";
import { cautionCopingItemsFor } from "@/lib/caution-coping-items-32";
import { ResultItemGrid } from "@/components/result/ResultItemGrid";
import { CAUTION_COPING_DECOY_ITEMS } from "@/lib/result-item-decoys";
import { buildMoshimoScenes } from "@/lib/moshimo-resolve";
import { MoshimoScenes } from "@/components/result/MoshimoScenes";
import {
  hasFullAccess,
  hasPremiumBundleAccess,
  hasSelfReportAccess,
  hasUnmeiAccess,
} from "@/lib/entitlements";
import { hasPartTwoAccess } from "@/lib/friend-stairs";
import { resolvePartTwo } from "@/lib/part-two-resolve";
import { PartTwoSections } from "@/components/result/PartTwoSections";
import {
  SceneCautionTeaser,
  SceneCautionList,
} from "@/components/result/SceneCautionTeaser";
import { BigFiveDivergingBars } from "@/components/result/BigFiveDivergingBars";
// 他己パート (他者評価/職業/みんなの目/他己フローティングCTA) と、
// 自己×友達の「自己認知ギャップ」発散バー(①)は /tako/[token] へ移設。
// ただし自己単体の発散バー(②「5つの軸で見るアナタ」)は自己ページの要素なので /me に残す。
import { computeJob, JOB_FRIEND_THRESHOLD, JOBS } from "@/lib/job";
import { classifyType } from "@/lib/diagnosis";
import { PaywallScrollButton } from "@/components/result/PaywallScrollButton";
import { LOCK_GIFT_CTA, UNLOCK_GIFT_BAR, UNLOCK_GIFT_CTA, lockCtaStyleFromParam } from "@/lib/lock-cta-style";
import { LockGiftBody, LockGiftTitle, LockUnlockTitle } from "@/components/result/LockGiftText";
import { LockBadgeGlyph } from "@/components/result/LockBadgeGlyph";
import { selfLockCtaArm } from "@/lib/self-lock-cta-test";
import { ResultReadMarker } from "@/components/result/ResultReadMarker";
import { MeUnmeiChatLauncher, PaidMeChatPreload } from "@/components/result/MeUnmeiChatLauncher";
import { PaywallModal } from "@/components/result/PaywallModal";
import {
  DiagnosisShareBand,
  JAGGED_CLIP_TOP,
} from "@/components/diagnosis/DiagnosisShareBand";
import { ResultViewTracker } from "@/components/result/ResultViewTracker";
import { FullAccessPromoCard } from "@/components/result/FullAccessPromoCard";
import { PaidUnlockWatcher } from "@/components/result/PaidUnlockWatcher";
import { PurchaseLoadingScreen } from "@/components/result/PurchaseLoadingScreen";
import { TakoAnswerWatchOnResult } from "@/components/result/TakoAnswerWatchOnResult";
import { TakoAttentionOnResult } from "@/components/result/TakoAttentionOnResult";
import { TakoBubbleReplayTrigger } from "@/components/result/TakoBubbleReplayTrigger";
import { ResultInviteCard } from "@/components/result/ResultInviteCard";
import {
  isResultInviteCardTiming,
  RESULT_INVITE_CARD_FRIENDS_ANCHOR_ID,
} from "@/lib/result-invite-card-timing";
import { withTakoEntry } from "@/lib/tako-entry";
import { MetaPurchaseDataLayer } from "@/components/MetaPurchaseDataLayer";
import { PreferredLocaleSync } from "@/components/result/PreferredLocaleSync";
import TopHeader from "@/components/top/TopHeader";
import TopFooter from "@/components/top/TopFooter";
import ResetResultSection from "./ResetResultSection";
import ResultAccuracyRating from "./ResultAccuracyRating";
import KoTopHeader from "@/components/ko/top/KoTopHeader";
import KoTopFooter from "@/components/ko/top/KoTopFooter";
import EnSiteHeader from "@/components/en/EnSiteHeader";
import EnSiteFooter from "@/components/en/EnSiteFooter";
import { MeStickyHeader } from "@/components/result/MeStickyHeader";
import { ResultUpgradeGenerationWatcher } from "@/components/result-upgrade/ResultUpgradeGenerationWatcher";
import { ResultUpgradeLineCta } from "@/components/result-upgrade/ResultUpgradeLineCta";
import { ResultUpgradeChatLauncher } from "@/components/result-upgrade/ResultUpgradeChatLauncher";
import { resultUpgradeRevealArm } from "@/lib/result-upgrade-reveal-test";
import { ShareModalOpenButton } from "@/components/result/ShareModalOpenButton";
import { ShareDiagnosisLink } from "@/components/share/ShareDiagnosisLink";
import type {
  BigFiveDimension,
  CModifier,
  NModifier,
} from "@/lib/types";
import type { AppResultLocale } from "@/i18n/result";
import {
  buildKoDeepDiveSections,
  buildKoPartTwo,
  buildKoSelfSections,
  KO_ME_COPY,
} from "@/i18n/ko/me";
import { KO_RESULT_TYPES } from "@/i18n/ko/result";
import { EN_RESULT_TYPES } from "@/i18n/en/result";
import {
  buildEnDeepDiveSections,
  buildEnMoshimoScenes,
  buildEnPartTwo,
  buildEnSelfSections,
} from "@/i18n/en/me";
import { ID_RESULT_TYPES } from "@/i18n/id/result";
import {
  buildIdDeepDiveSections,
  buildIdMoshimoScenes,
  buildIdPartTwo,
  buildIdSelfSections,
} from "@/i18n/id/me";
import {
  createMetaPurchaseClaimToken,
  verifyPaidSelfAccessCheckoutSession,
} from "@/lib/paid-checkout-session";
import { isUndiagnosedPlaceholderUser } from "@/lib/placeholder-user";
import {
  isResultUpgradeReady,
  resultUpgradeSelfSections,
  type ResultUpgradeRow,
} from "@/lib/result-upgrade";
import { loadResultUpgradeForUser } from "@/lib/result-upgrade-server";
import { BigDataReport } from "@/components/result/BigDataReport";
import { bigDataLockArm } from "@/lib/bigdata-lock-test";
import { headerFriendInviteArm } from "@/lib/header-friend-invite-test";
import { buildBigDataReport } from "@/lib/bigdata-report";
import bigDataSampleProfiles from "@/lib/bigdata-report-samples.json";
import { normalizeProfileAgeGroup, normalizeProfileGender } from "@/lib/diagnosis-profile";

const SITE_URL =
  resolveSiteUrl();
// 結果ページの本文の背景 (薄グレー)。日本語のタイプ紹介ページでは末尾のシェアの帯もこの色にする (2026-12-02)。
const RESULT_PAGE_BACKGROUND = "#F9F9FC";

// 鍵の後ろに敷く見本。どのタイプにも同じ説明を出す。
const BIGDATA_LOCK_DECOY_ITEMS = [
  { title: "あなたのめずらしい強み TOP3", body: "114万人と比べて、あなたが特に強く出ている3つの力と、それが光る場面。" },
  { title: "あなたの個性の強さ", body: "10の項目で、あなたの答えがどれだけ平均から離れているか。" },
  { title: "あなたと好相性の人は何人？", body: "114万人の中に、あなたと相性のいいタイプの人がどれくらいいるか。" },
  { title: "友達の目に映るあなた", body: "同じタイプの人が、友達からどう見られやすいか。" },
  { title: "32タイプの中のあなたのタイプ", body: "あなたのタイプが、32タイプの中でどれくらいめずらしいか。" },
  { title: "10の項目で見るあなた", body: "10の項目それぞれで、あなたがどちら側に寄っているか。" },
];

type StoredScores = Partial<Record<BigFiveDimension, number>> & {
  fullCode?: string;
  cModifier?: CModifier;
  nModifier?: NModifier;
  modifierLabel?: string;
};

interface PageProps {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

// /share/[code] (キャラシェア着地) から渡すシェア主情報。指定時は「獲得モード」:
// シェア主タイプのモックを解放後の見た目で描画しつつ、課金導線 (解除CTA/ロックカード/
// 課金カード/モーダル) を一切出さず、CTA を「無料で性格診断をする」(/diagnosis) に
// 統一する (2026-07-26 指示)。実ユーザーデータは参照しない (モックのみ)。
export interface ShareLandingInfo {
  sharerName: string;
  typeId: ThirtyTwoTypeId;
  inviteCode: string;
}

// Phase 1.5-α Day 12-Polish: 自己診断本文は 16 タイプ別実本文 (lib/self-result-content.ts)
// に置き換え。章タイトル・本文はそこを単一の source とする (旧プレースホルダー CHAPTERS は廃止)。

// users 行のうち /me が使う最小フィールド (本番DB行 / 開発プレビュー用モック 共通の型)。
type MeUserRow = {
  id: string;
  type_id: string | null;
  scores: unknown;
  display_name: string | null;
  invite_code: string | null;
  diagnosis_completed_at: string | null;
};

export default function MeResultPage(
  props: PageProps & { locale?: AppResultLocale; share?: ShareLandingInfo },
) {
  return <MeResultPageContent {...props} />;
}

async function MeResultPageContent({
  params,
  searchParams,
  locale = "ja",
  share,
}: PageProps & { locale?: AppResultLocale; share?: ShareLandingInfo }) {
  const { token } = await params;
  const sp = await searchParams;
  const isKorean = locale === "ko";
  const isEnglish = locale === "en";
  const isIndonesian = locale === "id";
  const localePrefix = isEnglish ? "/en" : isKorean ? "/ko" : isIndonesian ? "/id" : "";
  // 獲得モード (/share 経由)。previewType と同じモック描画だが、課金導線を出さない。
  const acquisition = share ?? null;
  // 獲得モードでは二人称 (あなた/アナタ) をシェア主の名前に置換する。読むのは訪問者で、
  // 「あなた」のままだと誰のトリセツか分からなくなるため (2026-07-26 指示)。
  // 通常モード (acquisition なし) では何もしない。
  const personalize = (text: string): string =>
    acquisition
      ? isKorean
        ? text.replaceAll("당신", `${acquisition.sharerName}님`)
        : isIndonesian
          ? text.replaceAll("Anda", acquisition.sharerName)
        : text
            .replaceAll("アナタ", `${acquisition.sharerName}さん`)
            .replaceAll("あなた", `${acquisition.sharerName}さん`)
      : text;
  const personalizeHeading = (text: string): string => {
    const personalized = personalize(text);
    if (!acquisition || !isKorean) return personalized;
    return personalized.replace(/^나의 /, `${acquisition.sharerName}님의 `);
  };

  // ===== プレビュー (token/Supabase を介さずモックスコアで結果ページを描画) =====
  // ?previewType=<32タイプID> 指定時、そのタイプの High/Low モックで描画する。実ユーザー
  // データは一切参照しない (モックのみ)。許可条件は「開発環境」または「/preview/[typeId]
  // 経由 (fromPreview=1)」。本番の通常フロー (?previewType 無し) には影響しない。
  // 例(dev): /me/x?previewType=earnest-elephant__N ／ 本番: /preview/earnest-elephant__N
  const rawPreview = typeof sp.previewType === "string" ? sp.previewType : "";
  const previewAllowed =
    process.env.NODE_ENV !== "production" || sp.fromPreview === "1";
  // 獲得モードはシェア主のタイプで常にモック描画 (searchParams は見ない)。
  const previewType: ThirtyTwoTypeId | null = acquisition
    ? acquisition.typeId
    : previewAllowed &&
        /^[a-z-]+__[NR]$/.test(rawPreview) &&
        sixteenTypes[baseIdOf(rawPreview as ThirtyTwoTypeId)]
      ? (rawPreview as ThirtyTwoTypeId)
      : null;
  // 本人購入は /me/[token]?paid=1 が完了着地。Stripe 検証は他の DB 取得と
  // 並列に進め、支払い済みの買い切り Session だけを計測候補にする。
  const paidCheckoutSessionPromise =
    !previewType && sp.paid === "1"
      ? verifyPaidSelfAccessCheckoutSession(sp.session_id)
      : Promise.resolve(null);
  // プレビューは既定で「解放後」の見た目 (コンテンツ QA 用) だが、?previewLock=1 を付けると
  // 未課金・友達0人の「ロック状態」(ロックカード + ぼかし + 最下部の課金カード) を描画する。
  // → 課金導線/ペイウォールの見た目をローカルで確認する用途。
  // 本番では、プレビューを必ずロック状態で描画する。クエリは誰でも書き換えられるので、
  // previewLock の有無で解放後の見た目を出し分けると、課金後に解放される本文が
  // 購入なしで読めてしまう。解放後の見た目 (コンテンツ QA) は開発環境だけで使う。
  const previewLocked =
    !acquisition &&
    previewType !== null &&
    (sp.previewLock === "1" || process.env.NODE_ENV === "production");
  // ローカル専用の購入後プレビュー。通常の ?previewType は本文確認用のため
  // 商品権利までは付与しないが、専用 dev ルートから previewProduct=full_access
  // を渡した場合だけ、現行 ¥499 完全版を購入済みとして画面全体を再現する。
  // production ではクエリを無視し、公開プレビューから権利状態を偽装できないようにする。
  const previewProduct =
    process.env.NODE_ENV === "development" &&
    previewType !== null &&
    sp.previewProduct === "full_access"
      ? "full_access"
      : null;
  // ローカル専用: 見本の結果ページの上に、完全版の購入直後の準備画面と解放の発表を流す
  // (結果ページへの着地まで確認するため)。"1" は20秒の準備画面から、"reveal" は発表から。
  // 例: /me/x?previewType=earnest-elephant__N&previewProduct=full_access&previewPurchaseLoading=reveal
  const previewPurchaseLoading =
    process.env.NODE_ENV === "development" &&
    previewType !== null &&
    (sp.previewPurchaseLoading === "1" || sp.previewPurchaseLoading === "reveal")
      ? sp.previewPurchaseLoading
      : null;
  const previewUpgrade =
    process.env.NODE_ENV === "development" &&
    previewType !== null &&
    sp.previewUpgrade === "1";
  // 7問を答え終えたあとの見せ方: 宝箱と特典ルーレットの半々 (lib/result-upgrade-reveal-test.ts、2026-12-03〜)。
  // ローカル専用: ?upsellReveal=roulette / ?upsellReveal=treasure で群を決めて見られる (本番では無視する)。
  const devUpsellReveal =
    process.env.NODE_ENV === "development" && (sp.upsellReveal === "roulette" || sp.upsellReveal === "treasure")
      ? sp.upsellReveal
      : undefined;
  // 公開タイプ別LP (/preview/[typeId]) 判定。ロック状態のモック描画だが、課金カードには
  // ダミーの owner_token="preview" を渡さない。未診断の訪問者は購入CTAから診断へ送り、
  // 実在ユーザーだけをCheckoutへ進める。シェアはモックの invite_code を使わず、
  // この公開タイプページ自身を共有する。
  // dev の課金導線QA (?previewType&previewLock=1、fromPreview 無し) は従来どおり。
  const publicPreview = previewLocked && sp.fromPreview === "1";
  // 公開タイプページは「① 五つの性格傾向」を出さないので、以降の章番号を1つ繰り上げる (2026-12-07 本人指示)。
  const chapterOffset = publicPreview ? 1 : 0;
  // ローカルの課金導線QA (?previewType&previewLock=1) では見積もりを取れないので、ページ末尾の宝箱と
  // 宝箱の演出を見本表示（計測・決済なし）で出す。本番の表示には影響しない。
  const devTreasurePreview =
    process.env.NODE_ENV === "development" && previewLocked && !publicPreview;
  // プレビュー用モックスコア: base16 の OCEA コード (＋/−) と N 軸から High=8 / Low=2 を組む。
  const previewScores: Record<BigFiveDimension, number> | null = previewType
    ? (() => {
        const code = sixteenTypes[baseIdOf(previewType)].code;
        const hi = (ax: string) => (code.includes(`${ax}＋`) ? 8 : 2);
        return {
          O: hi("O"),
          C: hi("C"),
          E: hi("E"),
          A: hi("A"),
          N: nAxisOf(previewType) === "N" ? 8 : 2,
        };
      })()
    : null;

  // ===== 1. token → users 行 (プレビュー時は Supabase を介さずモック) =====
  let user: MeUserRow | null;
  if (previewType) {
    user = {
      id: "preview",
      type_id: classifyType(previewScores!),
      scores: previewScores!,
      display_name: isEnglish ? "Preview" : isKorean ? "미리보기" : isIndonesian ? "Pratinjau" : "プレビュー",
      invite_code: "preview",
      diagnosis_completed_at: new Date(0).toISOString(),
    };
  } else {
    const { data, error: userErr } = await supabaseAdmin
      .from("users")
      .select(
        "id, type_id, scores, display_name, invite_code, owner_token, created_at, diagnosis_completed_at",
      )
      .eq("owner_token", token)
      .maybeSingle();
    if (userErr) {
      console.error("[/me/[token]] users lookup error:", userErr);
    }
    user = data as MeUserRow | null;
  }
  if (!user) {
    notFound();
  }
  const upsellRevealStyle = devUpsellReveal ?? resultUpgradeRevealArm(user.id as string);
  const currentSession = previewType ? null : await getSession();
  const ownsResultSession = currentSession?.id === user.id;
  if (!previewType && isUndiagnosedPlaceholderUser(user)) {
    const prefix = localePrefix;
    redirect(
      ownsResultSession ? `${prefix}/diagnosis` : `${prefix}/login`,
    );
  }

  // ===== 2. friend_perceptions (件数 + 平均スコア) =====
  // 件数は招待CTA / 人数ゲート (他者評価セクション) の判定に使う。
  // perceived_scores (Big Five 0-10) を取得し、自己認知ギャップ表示用に平均する。
  const { data: perceptionRows } = previewType
    ? { data: null }
    : await supabaseAdmin
        .from("friend_perceptions")
        .select(
          "id, perceived_scores, perceiver_name, qualitative_data, created_at",
        )
        .eq("target_user_id", user.id)
        .order("created_at", { ascending: true });
  const friendEvalCount = (perceptionRows ?? []).length;

  // ② 友達名・手紙・みんなの目 context は /tako へ移設 (owner-report-data.ts)。

  // 友達評価の平均 (0-10)。各軸、数値がある行だけを母数に平均。0 件なら null。
  const friendAvgScores: Partial<Record<BigFiveDimension, number>> | null =
    (() => {
      const rows = perceptionRows ?? [];
      if (rows.length === 0) return null;
      const dims: BigFiveDimension[] = ["E", "A", "O", "C", "N"];
      const acc: Record<BigFiveDimension, { sum: number; n: number }> = {
        E: { sum: 0, n: 0 },
        A: { sum: 0, n: 0 },
        O: { sum: 0, n: 0 },
        C: { sum: 0, n: 0 },
        N: { sum: 0, n: 0 },
      };
      for (const r of rows) {
        const ps = (r.perceived_scores ?? {}) as Record<string, unknown>;
        for (const d of dims) {
          const v = ps[d];
          if (typeof v === "number") {
            acc[d].sum += v;
            acc[d].n += 1;
          }
        }
      }
      const avg: Partial<Record<BigFiveDimension, number>> = {};
      for (const d of dims) if (acc[d].n > 0) avg[d] = acc[d].sum / acc[d].n;
      return avg;
    })();

  // ===== 5. ラベル + Big Five 導出 =====
  const stored = (user.scores ?? {}) as StoredScores;
  // 深掘り (TYPE_DEEP_DIVE) 用の 8 タイプ ID。user.scores から決定論的に導出
  // (classifyType は E/A/O のみ参照、欠損は中央 5.0 fallback)。
  const deepDiveTypeId = classifyType({
    E: stored.E ?? 5,
    A: stored.A ?? 5,
    O: stored.O ?? 5,
    C: stored.C ?? 5,
    N: stored.N ?? 5,
  });
  // 深掘り本文のゲート (三層モデル 第二部)。本文はここ (サーバ) で解決し、許可された
  // ぶんだけ props で渡す。解放条件 = self_report または既存 full_access。
  // 未解放ならキャリア/成長は body=null で返り、クライアントバンドルにも本文が乗らない。
  // プレビュー (モック) は DB を引かない。/preview/[typeId] の静的生成をビルド時の
  // Supabase 接続に依存させないためでもある (課金状態は previewLock で表現済み)。
  const [
    deepDivePaid,
    fullAccessPaid,
    premiumBundlePaid,
    destinyFeaturesPaid,
  ] = previewType
    ? previewProduct === "full_access"
      ? [true, true, previewUpgrade, true]
      : [false, false, false, false]
    : await Promise.all([
        hasSelfReportAccess(user.id as string),
        hasFullAccess(user.id as string),
        hasPremiumBundleAccess(user.id as string),
        hasUnmeiAccess(user.id as string),
      ]);
  // 自由回答には私的な内容が含まれるため、専用結果は owner_token を知るだけの閲覧者には
  // 出さず、本人セッションで開いた /me にだけ反映する。
  const previewCharacterImage = preferCutImage(
    thirtyTwoImagePath(previewType ?? "sparkle-dolphin__N"),
  );
  const previewResultUpgrade: ResultUpgradeRow | null = previewUpgrade && !isKorean
    ? {
        user_id: "preview",
        answers: [
          "映画を観たり、海の近くを散歩したりする",
          "初めてのレシピで料理を作ったこと",
          "穏やかで、よく人の話を聞く人",
          "お互いの時間を尊重しながら、安心して本音を話せること",
          "大切な人との時間を守りながら、新しい仕事にも挑戦すること",
        ],
        source_type_id: previewType ?? "sparkle-dolphin__N",
        source_character_path: previewCharacterImage,
        state: "ready",
        personalized_type_name: "静かな芯を持つ寄添者",
        personalized_intro:
          "映画の世界に静かに浸る夜も、海の気配を感じながら歩く時間も、心を元の位置へ戻すための大切な余白です。穏やかに見えて、内側には納得するまで続けたい負けず嫌いがある。新しいレシピを試すときの集中力も、仕事で挑戦を増やしたい気持ちも、その静かな芯から生まれています。大切な人の声の調子や会話の間をよく覚えていて、話せるときが来るまで待てるやさしさも、あなたらしさのひとつです。誰かとの時間を守ることと、自分の世界を広げること。その両方を大切にできる道を、急がず丁寧に選んでいけます。勢いだけで前へ進むのではなく、一度立ち止まって自分の感覚を確かめるからこそ、選んだあとの歩みはぶれにくい。静かな時間の中で育てた好奇心を、現実の一歩へ変えていける人です。",
        reading: {
          title: "あなたの静かな強さを読む鑑定書",
          subtitle: "映画に浸る夜、海の気配を探す散歩、新しいレシピ。日々の選び方に表れる、静かな強さの記録です。",
          sections: [
            {
              title: "静けさの中で、世界を広げる人",
              body: "休日の午後、部屋を少し暗くして映画を一本観る。物語の余韻が残ったまま近所を歩き、海の気配がする方へ足を延ばす。そんな時間が、あなたにとっての休息です。何もしないことで空っぽになるのではなく、好きな景色や言葉を静かに取り込みながら、散らばった気持ちを元の場所へ戻しています。\n\nにぎやかな場所が嫌いなわけではありません。ただ、外から届く刺激が多いほど、自分の感覚を確かめる時間も必要になります。誰かに急かされず、その日の気分で観るものや歩く道を選べること。その小さな自由が、心の調子を整えてくれます。周りに合わせる場面が続いたあとほど、一人で選べる時間が深い呼吸のように働きます。\n\nこうして取り戻した余白は、新しいレシピを試す好奇心や、仕事でもう一歩踏み込んでみたい気持ちへつながっています。休む時間と挑戦する時間は、あなたの中では別々ではありません。静かに過ごした夜の先で、次に試してみたいことが自然に浮かんできます。\n\n思いついたことをすぐ大きな目標にしないのも、あなたらしいところです。まずは味を少し変える、いつもと違う道を歩く、気になったことを一つ調べる。小さく試しながら、自分に合うものだけを残していく。その積み重ねによって、無理なく世界を広げていけます。",
            },
            {
              title: "大切な人を急かさず、そばにいる",
              body: "大切な人と一緒に過ごしているとき、あなたは相手の声の調子や、ふと途切れた会話をよく覚えています。何かあったのかなと思っても、すぐに答えを求めるのではなく、話せる空気になるまでそばにいる。相手の領域へ踏み込みすぎず、それでも一人にはしない距離を自然に選んでいます。\n\n言葉にされていない気持ちを感じ取れるぶん、相手が望むより先に動こうとする日もあります。喜んでほしい、安心してほしいという思いからしたことでも、反応が薄いと少しだけ心に残る。それでも責めるより、自分の受け取り方を見直そうとするため、本音が表に出るまでには時間がかかります。\n\nあなたが関係の中で本当に欲しいのは、いつも一緒にいることより、離れている時間にも信頼が残っていることです。話さない日があっても、次に会ったとき自然に続きを話せる。そんな関係では、世話を焼きすぎる必要がなくなり、あなた自身も安心して新しいことへ向かえます。\n\nだからこそ、大切な人には「何でもいい」ではなく、小さな希望を一つ伝えてみることが合っています。行きたい場所、食べたいもの、今日は少し静かにいたいという気分。相手に合わせる前に自分の希望を置くことは、わがままではありません。お互いの輪郭が見えるほど、あなたのやさしさは我慢ではなく信頼として届きます。",
            },
            {
              title: "納得できるところまで、静かに試す",
              body: "初めて作る料理では、手順どおりに完成させるだけでなく、次はもう少し味を変えてみようと考える。仕事でも、一度引き受けたことは自分が納得できるところまで整えたい。そうした小さな場面に、表からは見えにくい負けず嫌いが現れています。\n\n人と張り合って一番になりたい、という強さではありません。昨日の自分より少し分かることを増やしたい。途中で投げ出して、心に引っかかりを残したくない。その気持ちが、あなたをもう一度だけ試してみる方へ動かします。周りには穏やかに見えても、内側では細かな違いをよく見ていて、自分なりの基準を簡単には手放しません。\n\n仕事では、目的だけ渡されて方法を任される場面で力を発揮します。決まった手順を繰り返すより、もっと自然な進め方がないかを考え、少しずつ整えていく方が向いています。人の役に立つ実感があり、自分の工夫を試せる環境なら、静かな集中力が長く続きます。\n\n一方で、納得したい気持ちが強い日は、休むタイミングを見失うことがあります。そんなときは完成を急ぐより、「今日はここまで分かった」と区切る方があなたには合っています。続きが残っていても、それは失敗ではありません。考えを寝かせたあとに戻ると、前の日には見えなかった整え方を見つけられます。",
            },
            {
              title: "予定のない午後に現れる、あなたらしさ",
              body: "観たい映画を選び、気の向くまま歩き、帰ったら新しい料理を試してみる。予定を詰めない日の選び方に、自分の感覚を信じる姿勢が表れています。誰かが決めた正解より、その日の心が少し動いた方向を確かめながら選んでいます。\n\n急な出来事が起きたときも、いきなり前へ出るのではなく、まず周りの空気を見る。困っている人がいれば、相手が受け取りやすい形を考えてから声をかけます。その一拍があるため、派手には見えなくても、場を落ち着かせる役割を自然に引き受けています。\n\n予定どおりに進まない日は、最初こそ少し戸惑います。それでも、使える時間や今できることが見えてくると、気持ちを切り替えるのは早い方です。空いた時間に別の楽しみを見つけたり、翌日の準備へ回したりする。予想外を無理に喜ぼうとはしませんが、そのまま無駄にはしません。\n\n一人でいるときと誰かといるときで、あなたのやさしさは形を変えます。一人の時間では自分を整える静けさに、誰かといる時間では相手を急かさない余白になる。どちらも、目の前の時間を雑に扱いたくない気持ちから生まれています。日常の小さな選択にこそ、あなたの静かな芯がよく表れています。",
            },
            {
              title: "抱え込む前に、今日はここまでと決める",
              body: "納得したい気持ちが強い日は、休むタイミングを見失うことがあります。まだできる、もう少し整えたいと思うほど、終わりを自分で決めにくくなる。周りから見れば十分に進んでいても、自分の中では未完成の部分ばかりが目に入ります。\n\nさらに、大切な人のことが気になると、自分の疲れを後回しにしがちです。頼まれたことへ先に応え、空いた時間で自分の課題を進めようとするため、静かな夜ほどやることが増えていく。誰にも気づかれないまま余裕が減り、ある日急に何もしたくなくなることがあります。\n\nそんな日は、できなかったことを数えるより、「今日はここまで分かった」と言葉にして区切る方が合っています。休むことを予定の外に置かず、映画一本分の時間や、近所を一周する時間として先に確保する。具体的な形があると、罪悪感を持たずに立ち止まれます。\n\n深い青のノートには、完成したことではなく、試したことだけを星印で残してみてください。新しい味を一度試した。気になっていた仕事を調べた。大切な人へ自分の希望を一つ伝えた。小さな記録が増えるほど、歩みは思っているより続いていると分かります。自分の速度を守ることが、次の挑戦を長く楽しむための土台になります。",
            },
          ],
          closingMessage: "静かに過ごす夜も、新しいことを試す日も、どちらも同じあなたです。深い青のノートに小さな星を増やすように、自分の速度で進んでいけます。",
        },
        character_storage_path: "preview-character",
        text_model: "preview",
        image_model: "preview",
        attempts: 1,
        generation_started_at: new Date(0).toISOString(),
        generated_at: new Date(0).toISOString(),
        last_error: null,
        created_at: new Date(0).toISOString(),
        updated_at: new Date(0).toISOString(),
      }
    : null;
  const resultUpgrade =
    previewResultUpgrade ??
    ((locale === "ja" || isKorean) && ownsResultSession && fullAccessPaid && premiumBundlePaid
      ? await loadResultUpgradeForUser(user.id)
      : null);
  const resultUpgradeReady = isResultUpgradeReady(resultUpgrade);
  const upgradedSelfSections = resultUpgradeSelfSections(
    resultUpgradeReady ? resultUpgrade.reading : null,
  );
  // プレビュー (?previewType) は /tako のモック同様「解放後」の見た目で描画する (コンテンツ QA 用)。
  // 専用 dev ルートでは現行 ¥499 完全版の権利も再現する。
  // ただし ?previewLock=1 のときは未課金ロック状態を再現する (課金導線の確認用)。
  // 獲得モード (/share) は未課金相当で解決する (課金コンテンツの本文は解決しない =
  // フェイルクローズ)。ロックUI自体も hideLocked で出さず「無いもの」として扱う。
  const partTwoUnlocked = acquisition
    ? false
    : previewType
      ? !previewLocked
      : hasPartTwoAccess(deepDivePaid, friendEvalCount);
  // ※ 課金後の /tako 誘導ティーザー (FriendLoveTeaser/FriendTruthTeaser) は
  //    2026-07-26 指示で撤去。代わりに課金後は 運命の設計図 (/unmei) への
  //    運命の設計図を含むコースへのアップグレードセクションを最下部に出す。
  const showUnmeiPromo =
    !acquisition &&
    !destinyFeaturesPaid &&
    (previewType ? !previewLocked : deepDivePaid);
  // 現行の日本版 完全版を購入済みの人を、自由回答→専用結果生成の追加診断へつなぐ。
  const showResultUpgradePlaceholder =
    (locale === "ja" || isKorean) &&
    !acquisition &&
    !publicPreview &&
    fullAccessPaid &&
    destinyFeaturesPaid &&
    (!premiumBundlePaid || !resultUpgrade);
  const resultUpgradeOwnerName = user.display_name?.trim() || (isKorean ? "회원님" : "あなた");
  const resultUpgradeCtaLabel = premiumBundlePaid
    ? (isKorean ? "Alice의 질문에 답하기" : "Aliceの質問に答える")
    : (isKorean ? "결과 업그레이드" : "結果をアップグレード");
  const unmeiPurchaseProduct = isKorean || locale === "ja"
    ? "full_access"
    : fullAccessPaid
      ? "premium_bundle"
      : "full_access";
  const resultUpgradeFeatures = [
    {
      iconBg: "#F1EEFF",
      iconColor: "#6558D9",
      icon: (
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="9.5" cy="8" r="3.2" />
          <path d="M4 19c.7-3.8 2.6-5.8 5.5-5.8 2.2 0 3.8 1 4.8 2.8" />
          <path d="m18 3 .6 1.8 1.8.6-1.8.6-.6 1.8-.6-1.8-1.8-.6 1.8-.6L18 3Z" />
          <path d="m18.5 11.5.4 1.2 1.2.4-1.2.4-.4 1.2-.4-1.2-1.2-.4 1.2-.4.4-1.2Z" />
        </svg>
      ),
      title: (isKorean ? "나만의 캐릭터 생성" : "あなた専用のキャラクターを生成"),
      body: (isKorean ? "답변을 바탕으로 표정, 의상, 소품, 배경까지 나답게 꾸민 캐릭터를 만들어요." : "あなたの答えをもとに、表情・服装・小物・背景まで仕立てた、世界に一体だけのキャラクターが生まれます。"),
    },
    {
      iconBg: "#EAF5FF",
      iconColor: "#397DB8",
      icon: (
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 3h8l4 4v14H5V3Z" />
          <path d="M13 3v4h4M8 11h6M8 14.5h4" />
          <path d="m18.5 14 .5 1.5 1.5.5-1.5.5-.5 1.5-.5-1.5-1.5-.5 1.5-.5.5-1.5Z" />
        </svg>
      ),
      title: (isKorean ? "Alice가 작성하는 나만의 보고서" : "あなただけのためにAliceが鑑定書を作成"),
      body: (isKorean ? "기존 진단 결과와 5개 질문의 답변을 함께 읽고, 나만의 유형 이름과 자기 분석 결과, 전용 보고서를 만들어요." : "これまでの診断結果とあなたの質問に対する答えを合わせて、Aliceがあなた専用の鑑定書を作成します。"),
    },
    {
      iconBg: "#EAF8F2",
      iconColor: "#2F856E",
      icon: (
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 5h16v10H9l-5 4V5Z" />
          <path d="M8 10h.01M12 10h.01M16 10h.01" strokeWidth="2.7" />
        </svg>
      ),
      title: "LINEでAliceと対話できる",
      body: "完成したキャラクターと鑑定結果を知っているAliceに、結果のことや今の悩みをLINEで相談できます。",
    },
    {
      iconBg: "#FFF3D9",
      iconColor: "#9A6A24",
      icon: (
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M11.5 20C7 16.8 4 13.9 4 10.7c0-2.4 1.8-4.2 4.1-4.2 1.5 0 2.7.7 3.4 1.9.8-1.2 2-1.9 3.5-1.9 2.3 0 4 1.8 4 4.2 0 3.2-3 6.1-7.5 9.3Z" />
          <path d="m19 2.5.55 1.7 1.7.55-1.7.55L19 7l-.55-1.7-1.7-.55 1.7-.55L19 2.5Z" />
        </svg>
      ),
      title: "LINEでAliceに恋愛占い",
      body: "タロットや四柱推命を使って、気になる相手との相性など、恋愛に関することをAliceが占います。",
    },
  ];
  // 運命の設計図 アップセルカード。② 恋愛傾向の直後 (DeepDiveSections の loveFooter
  // スロット = 旧 FriendLoveTeaser の位置) に差し込む (2026-07-26 指示)。
  // 16P「プレミアムキャリアキット」参考: 柔らかいカード + 締まったタイポ +
  // 色分けした六角形アイコン + 特典を縦に読み進める構成 + 横長CTA。
  const unmeiPromoCard =
    !showUnmeiPromo && !showResultUpgradePlaceholder ? null : (
    <section
      aria-label={
        isEnglish
          ? fullAccessPaid
            ? "Everything plan benefits"
            : "Complete Edition benefits"
          : isKorean
          ? (showResultUpgradePlaceholder ? "나만의 결과 업그레이드" : "완전판 혜택")
          : isIndonesian
            ? "Manfaat Edisi Lengkap"
          : showResultUpgradePlaceholder
            ? "わたし専用キャラクターの案内"
            : fullAccessPaid
              ? "全部入りの特典"
              : "完全版の特典"
      }
    >
      <div
        className={`rounded-[23px] border px-5 py-10 md:px-14 md:py-14 ${"animate-premium-glow border-[#F1DDAA] shadow-[0_8px_24px_rgba(46,46,92,0.055)]"}`}
        style={{ backgroundColor: "#FFFFFF" }}
      >
        <div className="mx-auto mb-8 max-w-[800px] text-center md:mb-10">
          <span className={`mb-4 inline-flex rounded-full px-4 py-2 text-[12px] font-black tracking-[0.08em] md:text-[13px] ${"bg-[#FFF6DF] text-[#9A6A24]"}`}>
            {isEnglish
              ? fullAccessPaid
                ? "Unlocked with Everything"
                : "Unlocked with the Complete Edition"
              : isKorean
              ? (showResultUpgradePlaceholder ? `${resultUpgradeOwnerName}만을 위한 결과` : "완전판에서 잠금 해제")
              : isIndonesian
                ? "Terbuka dengan Edisi Lengkap"
              : showResultUpgradePlaceholder
                ? `${resultUpgradeOwnerName}専用`
                : fullAccessPaid
                  ? "全部入りで解放"
                  : "完全版で解放"}
          </span>
          <h2 className="mb-3 text-[24px] font-bold leading-[1.35] text-[#2E2E5C] md:text-[36px]">
            {isEnglish
              ? "Answer Alice’s questions to complete your Destiny Blueprint"
              : isKorean
              ? (showResultUpgradePlaceholder ? "Alice의 질문에 답하고, 나만의 결과를 완성해 보세요" : "질문에 답하고, 운명의 설계도를 완성해 보세요")
              : isIndonesian
                ? "Jawab pertanyaan Alice untuk melengkapi Peta Takdir Anda"
                : showResultUpgradePlaceholder
                  ? "7つの質問に答えて、あなた専用の結果へ"
                  : "Aliceの質問に答えて、運命の設計図を完成させよう"}
          </h2>
        </div>
        {/* Alice の吹き出しは 2026-08-26 撤去。同文は CTA で開くチャットの冒頭挨拶
            (ME_UNMEI_CHAT_INTRO_JA) として送られる。 */}
        <ul className="mx-auto mb-11 flex max-w-[820px] flex-col gap-7 md:mb-12 md:gap-8">
          {(showResultUpgradePlaceholder ? (isKorean ? resultUpgradeFeatures.slice(0, 2) : resultUpgradeFeatures) : [
            {
              iconBg: "#EAF5FF",
              iconColor: "#397DB8",
              icon: (
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7z" />
                  <path d="M14 2v5h5M9 13h6M9 17h4" />
                </svg>
              ),
              title: isEnglish
                ? "A four-chapter AI reading"
                : isKorean
                ? "4장으로 구성된 AI 별자리 리포트"
                : isIndonesian
                  ? "Pembacaan AI dalam empat bab"
                  : "4章立てのAI鑑定文",
              body: isEnglish
                ? "From the strengths you’ve built to the turning points ahead, your story is interpreted from beginning to end, with one practical next step."
                : isKorean
                ? "쌓아 온 강점, 관계 속의 나, 앞으로의 전환점, 마지막 메시지를 네 장에 담고, 바로 실천할 수 있는 작은 행동도 함께 제안해요."
                : isIndonesian
                  ? "Dari kekuatan yang Anda bangun hingga titik balik di masa depan, kisah Anda dibaca secara utuh dengan langkah praktis berikutnya."
                  : "幼少期から、これから訪れる転換点まで。あなたの物語を最初から最後まで読み解きます。",
            },
            {
              iconBg: "#F1EEFF",
              iconColor: "#6558D9",
              icon: (
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 5.5h14v10H9l-4 3v-13Z" />
                  <path d="m12 7.5.7 1.45 1.6.23-1.15 1.12.27 1.58L12 11.13l-1.43.75.27-1.58-1.15-1.12 1.6-.23L12 7.5Z" />
                </svg>
              ),
              title: isEnglish
                ? "Your personal astrologer — 30 chats"
                : isKorean
                ? "나만의 전담 점성술사"
                : isIndonesian
                  ? "30 percakapan dengan astrolog pribadi Anda"
                  : "専属AI占い師に相談30回",
              body: isEnglish
                ? "Because Alice already understands your personality and birth chart, you can get straight to the heart of love, work, relationships, and difficult choices."
                : isKorean
                ? "내 성격 진단과 출생 차트를 이해한 전담 점성술사에게 고민과 선택을 상담할 수 있어요. 완전판에는 채팅 30회가 포함됩니다."
                : isIndonesian
                  ? "Alice memahami kepribadian dan peta kelahiran Anda, sehingga pembahasan cinta, pekerjaan, hubungan, dan pilihan sulit dapat langsung menyentuh inti."
                  : "あなたの性格と星を全部知っている相手だから、話が早い。迷ったとき、いつでも。",
            },
            {
              iconBg: "#EAF8F2",
              iconColor: "#2F856E",
              icon: (
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.9" />
                  <path d="M12 3.5 19.36 16.25H4.64L12 3.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                  <circle cx="12" cy="3.5" r="1.5" fill="currentColor" />
                  <circle cx="19.36" cy="16.25" r="1.5" fill="currentColor" />
                  <circle cx="4.64" cy="16.25" r="1.5" fill="currentColor" />
                </svg>
              ),
              title: isEnglish
                ? "Your personal birth-chart wheel"
                : isKorean
                ? "나만의 출생 차트"
                : isIndonesian
                  ? "Roda peta kelahiran pribadi"
                  : "出生図ホイール",
              body: isEnglish
                ? "Recreate the sky at the moment you were born from your date, time, and place of birth, then see the planetary pattern in one personal chart."
                : isKorean
                ? "생년월일·출생 시간·출생지를 바탕으로 태어난 순간의 하늘을 재현하고, 천체의 배치를 나만의 한 장의 설계도로 그려 드려요."
                : isIndonesian
                  ? "Buat kembali langit saat Anda lahir dari tanggal, waktu, dan tempat lahir dalam satu peta pribadi."
                  : "生まれた瞬間の星の配置から、あなたが本来持っている素質を一枚に。",
            },
            {
              iconBg: "#FDECF3",
              iconColor: "#C45D86",
              icon: (
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                  <circle cx="9" cy="12" r="5.8" />
                  <circle cx="15" cy="12" r="5.8" />
                </svg>
              ),
              title: isEnglish
                ? "Personality profile × astrology"
                : isKorean
                ? "성격 진단과 별의 교차 해석"
                : isIndonesian
                  ? "Profil kepribadian × astrologi"
                  : "性格診断 × 星の掛け合わせ",
              body: isEnglish
                ? "Compare your Big Five personality profile with the temperament reflected in your birth chart, including where they reinforce—or challenge—each other."
                : isKorean
                ? "Big Five 진단에서 발견한 성격과 별이 보여 주는 기질을 나란히 살펴, 겹치는 부분과 작은 차이까지 읽어 드려요."
                : isIndonesian
                  ? "Bandingkan profil Big Five dengan temperamen dalam peta kelahiran, termasuk bagian yang saling menguatkan atau menantang."
                  : "「診断結果、当たってたけどなんで?」の答えが、星側から見えてきます。",
            },
            {
              iconBg: "#FFF3D9",
              iconColor: "#9A6A24",
              icon: (
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 20.5C7 17 3.5 13.7 3.5 9.9c0-2.7 2-4.7 4.6-4.7 1.6 0 3 .8 3.9 2.1.9-1.3 2.3-2.1 3.9-2.1 2.6 0 4.6 2 4.6 4.7 0 3.8-3.5 7.1-8.5 10.6Z" />
                </svg>
              ),
              title: isEnglish
                ? "Unlock compatibility readings"
                : isKorean
                  ? "궁합 진단 기능 잠금 해제"
                  : isIndonesian
                    ? "Buka pembacaan kecocokan"
                    : "相性診断機能を解放",
              body: isEnglish
                ? "See your compatibility from S to C, then explore how the relationship works in love, friendship, work, and moments of misunderstanding."
                : isKorean
                ? "궁금한 상대와의 궁합을 S~C 등급으로 확인하고 연애·우정·일 등 상황별 관계까지 읽어 드려요."
                : isIndonesian
                  ? "Lihat kecocokan dari peringkat S hingga C untuk cinta, persahabatan, pekerjaan, dan momen salah paham."
                  : "気になる相手との相性をS〜Cランクで判定。恋愛・友情・仕事、場面ごとの読み解きまで。",
            },
          ]).map((feature) => (
            <li
              key={feature.title}
              className="grid grid-cols-[58px_1fr] items-start gap-4 md:grid-cols-[72px_1fr] md:gap-6"
            >
              <span
                aria-hidden="true"
                className="flex h-[58px] w-[58px] items-center justify-center md:h-[68px] md:w-[68px]"
                style={{
                  clipPath:
                    "polygon(50% 0%, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)",
                  backgroundColor: feature.iconBg,
                  color: feature.iconColor,
                }}
              >
                {feature.icon}
              </span>
              <div className="pt-0.5 md:pt-1">
                <p className="text-[18px] font-bold leading-[1.45] text-[#2E2E5C] md:text-[22px]">
                  {feature.title}
                </p>
                <p className="mt-1.5 text-[14px] leading-[1.75] text-[#66657B] md:text-[16px]">
                  {feature.body}
                </p>
              </div>
            </li>
          ))}
        </ul>
        <div className="text-center">
          {showResultUpgradePlaceholder ? (
            <ResultUpgradeChatLauncher
              locale={isKorean ? "ko" : "ja"}
              ownerToken={previewType ? "preview" : token}
              existingAnswers={resultUpgrade?.answers ?? []}
              initialState={resultUpgrade?.state}
              premiumPaid={premiumBundlePaid}
              preview={Boolean(previewType)}
              placement="me_section"
              revealStyle={upsellRevealStyle}
              className={`inline-flex min-w-[260px] items-center justify-center gap-3 rounded-full px-9 py-4 text-[16px] font-bold text-white transition-all hover:-translate-y-0.5 md:min-w-[320px] md:text-[18px] ${"bg-[#9A6A24] shadow-[0_7px_18px_rgba(154,106,36,0.28)] hover:bg-[#80571E] hover:shadow-[0_10px_22px_rgba(154,106,36,0.32)]"}`}
            >
              {resultUpgradeCtaLabel}
              <span aria-hidden="true" className="text-xl font-medium">
                →
              </span>
            </ResultUpgradeChatLauncher>
          ) : (
            <MeUnmeiChatLauncher
              ownerToken={previewType ? null : token}
              locale={locale}
              product={unmeiPurchaseProduct}
              previewMode={Boolean(previewType)}
              className="inline-flex min-w-[260px] items-center justify-center gap-3 rounded-full bg-[#9A6A24] px-9 py-4 text-[16px] font-bold text-white shadow-[0_7px_18px_rgba(154,106,36,0.28)] transition-all hover:-translate-y-0.5 hover:bg-[#80571E] hover:shadow-[0_10px_22px_rgba(154,106,36,0.32)] md:min-w-[320px] md:text-[18px]"
            >
              {isEnglish ? "Answer Alice’s questions" : isKorean ? "Alice의 질문에 답하기" : isIndonesian ? "Jawab pertanyaan Alice" : "Aliceの質問に答える"}
              <span aria-hidden="true" className="text-xl font-medium">
                →
              </span>
            </MeUnmeiChatLauncher>
          )}
        </div>
      </div>
    </section>
  );
  const resolvedDeepDiveSections = resolveDeepDiveSections(deepDiveTypeId, stored, {
    hasFullAccess: partTwoUnlocked,
  });
  // 第二部「友達から見たアナタ (予測)」本文 (強み/あれっ?/取扱い方/ギャップ予告)。
  // 未解放時は本文を解決しない (フェイルクローズ)。sixteenTypeId/t32 は後段で導出するため
  // 解決自体は分類後 (下) で行う。
  // Day 12-Polish: 自己診断結果の表示は 16 タイプ (O/C/E/A 高低) で行う。
  // 既存の診断ロジック・スキーマは触らず、user.scores から決定的に派生する。
  const sixteenTypeId = classifySixteenType(stored);
  const sixteenType = sixteenTypes[sixteenTypeId];
  // 解釈B: フラグ on で本文・型名・essence・画像を32化。off=従来16 (完全に従来表示)。
  const flag32 = previewType ? true : isThirtyTwoEnabled();
  const t32 = classifyThirtyTwoType(stored);
  // 完全版の特典「キャラの壁紙とアイコン」。完全版を買った人の日本語の /me にだけ、上のバーに入口を出す。
  const wallpaperGift =
    locale === "ja" && fullAccessPaid && !previewType && !acquisition && !publicPreview
      ? wallpaperGiftPropsFor(token, t32)
      : undefined;
  // 第二部本文 (強み/あれっ?/取扱い方/ギャップ予告)。未解放時は本文なし (フェイルクローズ)。
  const partTwoRaw = isEnglish
    ? buildEnPartTwo(t32, stored, partTwoUnlocked)
    : isKorean
      ? buildKoPartTwo(t32, stored, partTwoUnlocked)
      : isIndonesian
        ? buildIdPartTwo(t32, stored, partTwoUnlocked)
      : resolvePartTwo(t32, sixteenTypeId, stored, {
          unlocked: partTwoUnlocked,
        });
  const moshimoScenes = isEnglish
    ? buildEnMoshimoScenes(stored, partTwoUnlocked)
    : isIndonesian
      ? buildIdMoshimoScenes(stored, partTwoUnlocked)
    : buildMoshimoScenes(stored, partTwoUnlocked, isKorean ? "ko" : "ja");
  // 獲得モード: 本文の二人称をシェア主の名前へ (🔒系は null のままなので触らない)。
  const partTwo = acquisition
    ? {
        ...partTwoRaw,
        dislikableTitles: undefined,
        likable: partTwoRaw.likable.map(personalize),
        weapons:
          partTwoRaw.weapons?.map((it) => ({
            ...it,
            title: personalize(it.title),
            body: personalize(it.body),
          })) ?? null,
      }
    : publicPreview
      ? // 公開のタイプ別ページは鍵つきブロックを出さないので、題名も送らない。
        { ...partTwoRaw, dislikableTitles: undefined }
      : partTwoRaw;
  const deepDiveSectionsRaw = isEnglish
    ? buildEnDeepDiveSections(t32, stored, partTwoUnlocked)
    : isKorean
      ? buildKoDeepDiveSections(t32, stored, partTwoUnlocked)
      : isIndonesian
        ? buildIdDeepDiveSections(t32, stored, partTwoUnlocked)
      : resolvedDeepDiveSections;
  // 獲得モードはロック要素をサーバ側で除去する。DeepDiveSections は client component の
  // ため、props に残すと見出しが RSC ペイロードに載ってしまう (本文は "" だが痕跡も消す)。
  // あわせて本文/見出しの二人称もシェア主の名前へ置換する。
  const resultAwareDeepDiveSections = upgradedSelfSections
    ? deepDiveSectionsRaw.map((section) => {
        const personalized =
          section.key === "love"
            ? upgradedSelfSections.love
            : section.key === "career"
              ? upgradedSelfSections.career
              : null;
        if (!personalized) return section;
        return {
          ...section,
          tab: personalized.title,
          body: personalized.body,
          blocks: undefined,
          locked: false,
        };
      })
    : deepDiveSectionsRaw;
  const deepDiveSections = acquisition
    ? resultAwareDeepDiveSections
        .filter((s) => !s.locked && s.body !== null)
        .map((s) => ({
          ...s,
          tab: personalize(s.tab),
          note: personalize(s.note),
          body: s.body === null ? null : personalize(s.body),
          blocks: s.blocks
            ?.filter((b) => !b.locked)
            .map((b) => ({
              ...b,
              heading: personalizeHeading(b.heading),
              body: personalize(b.body),
            })),
        }))
    : resultAwareDeepDiveSections;
  // ※「みんなの目」(他己) は /tako/[token] へ移設。/me では算出しない。
  // /me ヒーローのバンド背景色: グループ別の濃トーン (16P の色帯参考)。
  // キャラ画像は透過版を使い、白文字の称号・ラベルが立つ濃さにする。
  const resultGroup = flag32 ? thirtyTwoGroup(t32) : "unknown";
  const { heroBg, codeTint } = heroColorsForGroup(resultGroup);
  const resultActionTone = resultActionColorsForGroup(resultGroup);
  const resultActionButtonStyle = {
    backgroundColor: resultActionTone.accent,
    boxShadow: `0 4px 0 ${resultActionTone.shadow}`,
  };
  const resultThemeStyle = {
    background: RESULT_PAGE_BACKGROUND,
    "--result-action-color": resultActionTone.accent,
    "--result-action-shadow": resultActionTone.shadow,
  } as CSSProperties;
  const sectionsRaw = isEnglish
    ? buildEnSelfSections(t32, stored)
    : isKorean
      ? buildKoSelfSections(t32, stored)
      : isIndonesian
        ? buildIdSelfSections(t32, stored)
      : flag32
        ? selfContentFor(t32)
        : selfResultContent[sixteenTypeId];
  // 獲得モード: ①基本特性/⑥注意点の本文もシェア主の名前へ。
  const sections = acquisition
    ? sectionsRaw.map((s) => ({
        ...s,
        title: personalize(s.title),
        ...(s.heading ? { heading: personalize(s.heading) } : {}),
        body: personalize(s.body),
      }))
    : sectionsRaw;
  const dispEssence = isEnglish
    ? EN_RESULT_TYPES[t32].essence
    : isKorean
      ? KO_RESULT_TYPES[t32].essence
      : isIndonesian
        ? ID_RESULT_TYPES[t32].essence
      : flag32
        ? thirtyTwoEssence(t32)
        : sixteenType.essence;
  const dispName =
    flag32 || isEnglish || isKorean || isIndonesian ? dispEssence : sixteenType.name;
  const displayEssence = resultUpgradeReady
    ? resultUpgrade.personalized_type_name
    : dispEssence;
  // キャラ画像: /types と同じく背景除去済みの透過版 (characters/cut) を優先。
  //   v3 原画の地色は帯色と微妙にズレて四角い縁が見えるため、透過版なら帯に完全に馴染む。
  //   透過版が無いタイプのみ v3 にフォールバック。
  const v3Image = thirtyTwoImagePath(t32);
  const dispImage = preferCutImage(v3Image);
  const displayCharacterImage = resultUpgradeReady
    ? previewUpgrade
      ? previewCharacterImage
      : `/api/result-upgrade/character/${encodeURIComponent(token)}${
          resultUpgrade.generated_at
            ? `?v=${encodeURIComponent(resultUpgrade.generated_at)}`
            : ""
        }`
    : dispImage;
  // SP ヒーローの画像引き上げ量。画像上端の透過余白が小さいキャラは、
  // 称号や OCEAN コードに重ならないよう引き上げを弱める。
  const cutTopMargin: number | undefined = (
    characterImages.cutTopMargin as Record<string, number>
  )[path.basename(dispImage.split(/[?#]/, 1)[0])];
  const heroPullClass = resultUpgradeReady
    ? "mt-0"
    : cutTopMargin === undefined || cutTopMargin >= 0.1
      ? "-mt-8"
      : cutTopMargin >= 0.05
        ? "-mt-4"
        : "mt-0";
  // 挿絵 (シーン別イラスト・16P の章間イラスト参考):
  //   public/characters/scenes/ に「置くだけで自動表示」(無ければ非表示)。
  //   variant: normal1 / normal2 (通常2種) ・ love (恋愛) ・ work (仕事) ・ school (学校)。
  //   解決順: キャラ別 <slug>_<variant>.png → グループ共通 <group>_<variant>.png
  //   (例 jellyfish_N_love.png → sea_love.png)
  const sceneSlug = path.basename(v3Image).replace(/\.\w+$/, "");
  // 診断結果のヒーローは、動画の圧縮感を避けるため 1024px の透過静止画を表示する。
  // 他画面のキャラクターアニメーションは従来どおり維持する。
  const sceneGroup = flag32 ? thirtyTwoGroup(t32) : null;
  const sceneImage = (variant: string): string | null => {
    const candidates = [
      `${sceneSlug}_${variant}.webp`,
      ...(sceneGroup ? [`${sceneGroup}_${variant}.webp`] : []),
    ];
    for (const name of candidates) {
      if (characterImages.scenes.includes(name)) {
        return versionCharacterAssetPath(`/characters/scenes/${name}`);
      }
    }
    return null;
  };
  // 説明文(oneLiner): on=32キャラ一文 / off=従来16。
  const dispDesc = isEnglish
    ? EN_RESULT_TYPES[t32].oneLiner
    : isKorean
      ? KO_RESULT_TYPES[t32].oneLiner
      : isIndonesian
        ? ID_RESULT_TYPES[t32].oneLiner
      : flag32
        ? thirtyTwoOneLiner(t32)
        : sixteenType.oneLiner;
  const inviteCode = ((user.invite_code as string | null) ?? "").trim();
  // 自己診断結果の固定バーは、友達評価の依頼ではなくキャラクター共有に専念する。
  // 共有先は per-owner のキャラOGが出る獲得ページ。
  const characterShareUrl = `${SITE_URL}${localePrefix}/share/${inviteCode}`;
  const resultShareUrl = acquisition
    ? undefined
    : publicPreview && previewType
      ? `${SITE_URL}${localePrefix}/preview/${encodeURIComponent(previewType)}`
      : characterShareUrl;
  const acquisitionDiagnosisHref = acquisition
    ? `${localePrefix}/diagnosis?source=${encodeURIComponent(acquisition.inviteCode)}`
    : undefined;
  // 動物＋職業システム: 動物は 16 タイプの bare 動物名、職業は他者評価平均から決定
  // (友達 JOB_FRIEND_THRESHOLD 人未満は null = 未定)。
  const animalName = isEnglish
    ? EN_RESULT_TYPES[t32].animal
    : isKorean
      ? KO_RESULT_TYPES[t32].animal
      : isIndonesian
        ? ID_RESULT_TYPES[t32].animal
      : flag32
        ? thirtyTwoAnimal(t32)
        : sixteenType.animal;
  const job = computeJob(friendAvgScores, friendEvalCount);

  // ?revealDemo=1 のときだけ、職業を仮の「記者」で差し込む開発用表示。
  const forceReveal = sp.revealDemo === "1";
  const displayJob = job ?? (forceReveal ? JOBS.reporter : null);
  // ヒーロー見出し: 小ラベル「あなたの性格タイプ:」+ 称号(essence)の大見出し。
  // どちらも白文字 (色帯の上に乗せる 16P の構図)。SP=中央 / PC=左寄せ。
  // ※ name/animal データは温存 (job 表示等で参照)。表示からのみ除外。
  // OCEAN コード行 (大文字小文字方式): 各軸の高低 (stored スコア ≥5 = 高) を文字の大小で表す。
  //   高 = 大文字・40px・weight800・#2B2A6B / 低 = 小文字・27px・#2B2A6B 40% (baseline 揃え)。
  //   ●○ インジケータは廃止 (大小で高低が伝わる)。ラベル「BIG FIVE CODE」は維持。
  const oceanIsHigh = (k: BigFiveDimension) =>
    (typeof stored[k] === "number" ? (stored[k] as number) : 5) >= 5;
  // 拡散シェア文用のコード表記 (ヒーローの大小方式と同じ: 高=大文字 / 低=小文字)。例 "OCeAN"。
  const dispCode = (["O", "C", "E", "A", "N"] as BigFiveDimension[])
    .map((k) => (oceanIsHigh(k) ? k : k.toLowerCase()))
    .join("");
  // キャラ名言 (サブコピー) はヒーローから撤去 (16P 構成に合わせラベル+称号+OCEAN のみ)。
  const paidCheckoutSession = await paidCheckoutSessionPromise;
  const paidAccessProduct =
    paidCheckoutSession?.product === "premium_bundle"
      ? "premium_bundle"
      : paidCheckoutSession?.product === "full_access"
        ? "full_access"
        : "self_report";
  const waitingForPaidAccess =
    paidAccessProduct === "premium_bundle"
      ? !premiumBundlePaid
      : paidAccessProduct === "full_access"
        ? !fullAccessPaid
        : !deepDivePaid;
  const shouldTrackMetaPurchase = paidCheckoutSession?.userId === user.id;
  const metaPurchaseClaimToken =
    shouldTrackMetaPurchase && paidCheckoutSession
      ? createMetaPurchaseClaimToken(paidCheckoutSession.id)
      : null;
  // /share と公開プレビューは /me の表示コンポーネントを再利用するが、本人結果ではない。
  // result_viewed や本人向けバッジを疑似 token (`share-*`) で発火させない。
  const isOwnedResult = !previewType && !acquisition && !publicPreview;
  const headerFriendInvite =
    locale === "ja" &&
    Boolean(inviteCode) &&
    friendEvalCount === 0 &&
    !acquisition &&
    !publicPreview &&
    ((isOwnedResult && (await headerFriendInviteArm(token)) === "invite") ||
      (process.env.NODE_ENV === "development" && previewType !== null && sp.headerInvite === "1"));
  const resultInviteUrl = `${SITE_URL}/friend/${encodeURIComponent(inviteCode || "preview")}`;
  // 友達診断ページの招待カードと同じ見本 (本人のタイプで作る・友達1人分)。
  const resultInviteDemoHref = `/tako/preview?previewType=${encodeURIComponent(t32)}&friends=1&fromPreview=1&demo=1${
    inviteCode ? `&invite=${encodeURIComponent(inviteCode)}` : ""
  }`;
  // ⑦「114万人の中のあなた」(日本語版完全版の9つ目の特典。2026-12-04 本人の明示的な決定。docs/COMMERCE_CATALOG.md)。
  // 完全版の購入者は全員 (これまでの購入者も) 、決済後に戻るこの結果ページで読める。出し分けはしない。
  // 本人の結果ページでは本人の回答を使う。年代・性別 (user_demographics) は本人のログインで開いたときだけ使い、
  // URL を知っているだけの閲覧者には年代・性別の段を出さない (答えていない人にも出さない)。
  // 見本 (開発環境だけ) は /me/x?previewType=<32タイプID>&previewProduct=full_access で、タイプの見本の回答を使う
  // (年代・性別は &age=20s_early&gender=female で指定できる)。
  const bigDataReport =
    locale === "ja" &&
    fullAccessPaid &&
    (previewType !== null || isOwnedResult)
      ? await (async () => {
          if (previewType) {
            const samples: Partial<Record<ThirtyTwoTypeId, Parameters<typeof buildBigDataReport>[0]>> =
              bigDataSampleProfiles;
            const sample = samples[previewType];
            return sample
              ? buildBigDataReport(sample, {
                  ageGroup: normalizeProfileAgeGroup(sp.age) ?? undefined,
                  gender: normalizeProfileGender(sp.gender) ?? undefined,
                })
              : null;
          }
          // 読み込みや計算に失敗しても結果ページは止めず、⑦を出さないだけにする。
          try {
            const { data: demographics } = ownsResultSession
              ? await supabaseAdmin
                  .from("user_demographics")
                  .select("age_group, gender")
                  .eq("user_id", user.id as string)
                  .maybeSingle()
              : { data: null };
            return buildBigDataReport(user.scores as Parameters<typeof buildBigDataReport>[0], {
              ageGroup: demographics?.age_group ?? undefined,
              gender: demographics?.gender ?? undefined,
            });
          } catch (error) {
            console.error("[me] bigdata report failed:", error instanceof Error ? error.message : error);
            return null;
          }
        })()
      : null;
  const bigDataLockedReport =
    locale === "ja" &&
    !fullAccessPaid &&
    !partTwoUnlocked &&
    !acquisition &&
    !publicPreview &&
    ((isOwnedResult && (await bigDataLockArm(token)) === "show") ||
      (process.env.NODE_ENV === "development" &&
        previewType !== null &&
        previewLocked &&
        sp.bigdataLock !== "hide"))
      ? (() => {
          try {
            if (previewType) {
              const samples: Partial<Record<ThirtyTwoTypeId, Parameters<typeof buildBigDataReport>[0]>> =
                bigDataSampleProfiles;
              const sample = samples[previewType];
              return sample ? buildBigDataReport(sample) : null;
            }
            return buildBigDataReport(user.scores as Parameters<typeof buildBigDataReport>[0]);
          } catch (error) {
            console.error("[me] locked bigdata report failed:", error instanceof Error ? error.message : error);
            return null;
          }
        })()
      : null;
  // 鍵のカードと上部バーの見せ方（lib/lock-cta-style.ts）。日本語・本人・未課金の出し分け（lib/self-lock-cta-test.ts）は
  // 2026-12-04 に終了し、全員 lock（従来）。開発環境の見本は ?ctaStyle=lock / unlock / gift で指定できる。
  const lockStyle =
    process.env.NODE_ENV !== "production" && typeof sp.ctaStyle === "string"
      ? lockCtaStyleFromParam(sp.ctaStyle)
      : locale === "ja" && isOwnedResult && !partTwoUnlocked
        ? selfLockCtaArm(user.id as string)
        : "lock";
  const lockGift = lockStyle === "gift" && locale === "ja";
  const lockHybrid = lockStyle === "unlock" && locale === "ja";
  // 章ごとの読み進みの記録 (ResultReadMarker、2026-12-01)。日本語・未課金の本人の結果ページだけ。
  // ローカルの課金導線QA (?previewType&previewLock=1) では目印の動きを確かめられるよう出す (token は送らない)。
  const trackReadProgress =
    locale === "ja" &&
    !partTwoUnlocked &&
    (isOwnedResult ||
      (process.env.NODE_ENV === "development" && previewLocked && !publicPreview));
  const readProgressToken = isOwnedResult ? token : null;
  // 完全版の購入直後の準備画面。日本語の本人の full_access 購入なら全員に出す。
  //   2026-11-26 0:00 JST から半分にだけ出す A/B (群 = sha256(`ja_purchase_loading_v1:${user.id}`) の
  //   先頭バイトが奇数なら出す) だったが、同日に本人指示で全員に出すことにした。
  const showPurchaseLoading =
    isOwnedResult &&
    locale === "ja" &&
    sp.paid === "1" &&
    paidCheckoutSession?.product === "full_access" &&
    shouldTrackMetaPurchase;

  return (
    // 背景は全面白。ヒーローのキャラ画像をフルブリード (モバイル全幅 / md 以上は max-w-[640px]
    // 中央寄せ) で見せ、グループ色の背景帯 (旧 heroBand) は撤去した。
    // 最外周の枠線・カード・中央寄せ余白は撤去のまま、本文は左右ぎりぎり + PC 上限 1080px。
    <>
      {isOwnedResult && ownsResultSession && user.diagnosis_completed_at && (
        <XTrack
          eventIds={X_DIAGNOSIS_COMPLETE_EVENT_IDS}
          params={{ conversion_id: user.id }}
          requireDiagnosisCompletion
        />
      )}
      {shouldTrackMetaPurchase &&
        paidCheckoutSession &&
        metaPurchaseClaimToken && (
          <MetaPurchaseDataLayer
            checkoutSessionId={paidCheckoutSession.id}
            product={paidCheckoutSession.product}
            claimToken={metaPurchaseClaimToken}
          />
        )}
      {/* 決済直後 (?paid=1) だが webhook 反映がまだで未課金表示のとき、「決済処理中...」を出して
          status をポーリング → full 反映で自動的にロック解除表示へ (払ったのにロック→再購入 を防ぐ)。 */}
      {/* 完全版の準備画面を出すときは、反映待ちも準備画面の中で扱う (20秒後に反映前なら PaidUnlockWatcher へ)。 */}
      {(showPurchaseLoading || previewPurchaseLoading) && (
        <PurchaseLoadingScreen
          ownerToken={token}
          waitingForAccess={previewPurchaseLoading ? false : waitingForPaidAccess}
          preview={previewPurchaseLoading !== null}
          // 見本の結果ページでは、着地まで見せて止める (/dev/purchase-loading-preview はくり返す)。
          previewRepeat={false}
          durationMs={previewPurchaseLoading === "reveal" ? 600 : undefined}
          self={{
            face: preferFaceImage(v3Image),
            typeName: dispEssence,
            heroColor: heroBg,
            buttonColor: resultActionTone.accent,
            buttonShadow: resultActionTone.shadow,
          }}
        />
      )}
      {isOwnedResult && sp.paid === "1" && waitingForPaidAccess && !showPurchaseLoading && (
        <PaidUnlockWatcher
          ownerToken={token}
          locale={locale}
          product={paidAccessProduct}
        />
      )}
      {/* 友達診断の赤バッジ付与: /me を表示した全員に言語を問わず1回。
          課金済みなら付与せず、残っている未確認バッジも消す (2026-11-19 指示)。 */}
      {isOwnedResult && (
        <TakoAttentionOnResult
          ownerToken={token}
          paid={fullAccessPaid || premiumBundlePaid}
        />
      )}
      {/* 開いている間に友達の新しい回答が届いたら、上の赤バッジと吹き出しを付け直す (2026-12-03)。 */}
      {isOwnedResult && (
        <TakoAnswerWatchOnResult
          ownerToken={token}
          initialCount={friendEvalCount}
          enabled={!fullAccessPaid && !premiumBundlePaid}
        />
      )}
      {isOwnedResult && showUnmeiPromo && <PaidMeChatPreload />}
      {/* 運命(占星術)の赤バッジは 2026-11-19 に廃止 (赤バッジは友達診断だけ)。 */}

      {/* 表示計測 (result_viewed / result_revisited)。
          プレビュー (?previewType) はモック描画なので計測しない。 */}
      {isOwnedResult && (
        <>
          <PreferredLocaleSync ownerToken={token} locale={locale} />
          <ResultViewTracker ownerToken={token} friendCount={friendEvalCount} />
        </>
      )}
    {/* 16P と同じスクロール連動ヘッダー。/me はヘッダー直下にシェアバーを常時表示
        (ヘッダーが隠れてもバーは残る)。解除CTAは未解放時のみ (2026-07-15 指示)。 */}
    <MeStickyHeader
      showUnlockCta={acquisition || publicPreview ? false : !partTwoUnlocked}
      // 贈り物の見せ方（見本）では、友達診断ページと同じ「特典を受け取る」（プレゼントの箱）にする。
      {...(lockGift
        ? { unlockCtaLabel: LOCK_GIFT_CTA, unlockCtaIcon: "gift" as const }
        : lockHybrid
          ? { unlockCtaLabel: UNLOCK_GIFT_BAR, unlockCtaIcon: "gift" as const }
          : {})}
      shareUrl={resultShareUrl}
      friendShareUrl={
        (isOwnedResult ||
          (process.env.NODE_ENV === "development" && previewType !== null)) &&
        inviteCode
          ? `${SITE_URL}${localePrefix}/friend/${encodeURIComponent(inviteCode)}`
          : undefined
      }
      friendDiagnosisHref={
        (isOwnedResult ||
          (process.env.NODE_ENV === "development" && previewType !== null))
          ? withTakoEntry(`${localePrefix}/tako/${encodeURIComponent(token)}`, "me_sticky_header")
          : undefined
      }
      friendInvite={
        headerFriendInvite
          ? {
              ownerToken: token,
              inviteCode: inviteCode || "preview",
              inviteUrl: resultInviteUrl,
              demoHref: resultInviteDemoHref,
              previewMode: !isOwnedResult,
            }
          : undefined
      }
      ownerToken={acquisition || publicPreview ? undefined : token}
      inviteCode={acquisition?.inviteCode ?? (publicPreview ? undefined : inviteCode)}
      qrImageSrc={isOwnedResult ? preferFaceImage(v3Image) : null}
      diagnosisCta={Boolean(acquisition) || publicPreview}
      // 公開タイプページ (/preview/[typeId]) は上のバーを出さず、ヘッダーだけにする (2026-12-07 本人指示)。
      hideBar={publicPreview}
      diagnosisCtaHref={acquisitionDiagnosisHref}
      diagnosisCtaTrackSource={acquisition ? "sticky_bar" : undefined}
      diagnosisCtaEvent="share_to_diagnosis_clicked"
      previewMode={previewType !== null}
      // 完全版の特典「キャラの壁紙とアイコン」の入口。完全版を買った人の日本語の /me にだけ出す。
      wallpaperGift={wallpaperGift}
      essence={displayEssence}
      code={dispCode}
      reportHref={
        resultUpgradeReady
          ? `${localePrefix}/result-upgrade/reading`
          : showResultUpgradePlaceholder
            ? undefined
          : showUnmeiPromo
          ? isEnglish
            ? "/en/unmei"
            : isKorean
              ? "/ko/unmei"
              : isIndonesian
                ? "/id/unmei"
              : "/unmei"
          : !acquisition &&
              !publicPreview &&
              (previewType ? partTwoUnlocked : deepDivePaid)
            ? isEnglish
              ? previewType
                ? undefined
                : `/en/report/${encodeURIComponent(token)}/pdf`
              : isIndonesian
                ? previewType
                  ? undefined
                  : `/id/report/${encodeURIComponent(token)}/pdf`
              : previewType
                ? `/report/preview/pdf?previewType=${encodeURIComponent(previewType)}${isKorean ? "&locale=ko" : ""}`
                : `/report/${encodeURIComponent(token)}/pdf${isKorean ? "?locale=ko" : ""}`
            : undefined
      }
      reportLabel={
        resultUpgradeReady
          ? (isKorean ? "나만의 보고서 보기" : "専用鑑定書を見る")
          : showUnmeiPromo
          ? isEnglish
            ? "Upgrade my result"
            : isKorean
              ? "결과 업그레이드"
              : isIndonesian
                ? "Tingkatkan hasil saya"
              : "結果をアップグレード"
          : isEnglish
            ? "Download my PDF"
            : isKorean
              ? "자기 분석 PDF 다운로드"
              : isIndonesian
                ? "Unduh PDF analisis diri"
              : "自己分析PDFをダウンロード"
      }
      reportIcon={showUnmeiPromo ? "upgrade" : "download"}
      reportOpensPaywall={showUnmeiPromo}
      circleTone={
        locale === "ja" && premiumBundlePaid && !acquisition && !publicPreview && (ownsResultSession || previewUpgrade)
          ? "line"
          : showUnmeiPromo || showResultUpgradePlaceholder ? "gold" : undefined
      }
      group={resultGroup}
      reportCta={
        locale === "ja" && premiumBundlePaid && !acquisition && !publicPreview && (ownsResultSession || previewUpgrade) ? (
          <ResultUpgradeLineCta ownerToken={previewUpgrade ? "preview" : token} preview={previewUpgrade} />
        ) : showResultUpgradePlaceholder ? (
          <ResultUpgradeChatLauncher
              locale={isKorean ? "ko" : "ja"}
            ownerToken={previewType ? "preview" : token}
            existingAnswers={resultUpgrade?.answers ?? []}
            initialState={resultUpgrade?.state}
            premiumPaid={premiumBundlePaid}
            preview={Boolean(previewType)}
            placement="me_header"
              revealStyle={upsellRevealStyle}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full px-4 py-1.5 text-center text-[12px] font-bold leading-[1.2] text-white transition-transform hover:translate-y-0.5 active:scale-[0.99] sm:min-h-11 sm:px-5 sm:text-[13px]"
            style={resultActionButtonStyle}
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 20V6" />
              <path d="m7 11 5-5 5 5" />
              <path d="M19 2v4M17 4h4" />
              <path d="M5 16v4M3 18h4" />
            </svg>
            {resultUpgradeCtaLabel}
          </ResultUpgradeChatLauncher>
        ) : showUnmeiPromo ? (
          <MeUnmeiChatLauncher
            ownerToken={previewType ? null : token}
            locale={locale}
            product={unmeiPurchaseProduct}
            previewMode={Boolean(previewType)}
            source="unmei_upgrade_sticky"
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full px-4 py-1.5 text-center text-[12px] font-bold leading-[1.2] text-white transition-transform hover:translate-y-0.5 active:scale-[0.99] sm:min-h-11 sm:px-5 sm:text-[13px]"
            style={resultActionButtonStyle}
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 20V6" />
              <path d="m7 11 5-5 5 5" />
              <path d="M19 2v4M17 4h4" />
              <path d="M5 16v4M3 18h4" />
            </svg>
            {isEnglish
              ? "Upgrade my result"
              : isKorean
                ? "결과 업그레이드"
                : isIndonesian
                  ? "Tingkatkan hasil saya"
                : "結果をアップグレード"}
          </MeUnmeiChatLauncher>
        ) : undefined
      }
      locale={locale}
    >
    {isEnglish ? <EnSiteHeader /> : isKorean ? <KoTopHeader /> : <TopHeader locale={isIndonesian ? "id" : "ja"} />}
    </MeStickyHeader>
    {/* 本文〜末尾CTA/課金カードまでを薄グレー1枚で面にする (16P 参考・2026-08-26)。
        main 単体に塗ると main 外の課金カード/末尾CTAの帯だけ白く抜けて継ぎ目が
        出るため、ラッパーで包んで塗る。 */}
    {isOwnedResult &&
      ownsResultSession &&
      premiumBundlePaid &&
      resultUpgrade && (
        <ResultUpgradeGenerationWatcher locale={isKorean ? "ko" : "ja"} initialState={resultUpgrade.state} />
      )}
    <div style={resultThemeStyle}>
    <main
      className={`relative min-h-screen overflow-x-clip px-4 md:px-8 ${
        publicPreview || resultUpgradeReady ? "pb-0" : "pb-6 md:pb-10"
      }`}
    >
      {/* 枠・カード(水色ボーダー/角丸/grid-bg/カードpadding)を撤去。背景は全面 main の
          薄グレー #F9F9FC (16P 参考・2026-08-26。白カード類が浮き上がる)。
          本文は左右ぎりぎり (mobile px-4 / PC px-8) まで広げ、PC は上限 max-w-[1080px] で中央寄せ。
          overflow-x-clip はヒーロー画像のフルブリード (w-screen) の横はみ出し抑止用。 */}
      <div className="relative z-10 max-w-[1080px] mx-auto">
        {/* 全幅カラー帯の旧ヒーロー。称号/OCEAN/キャラクターを一つの面にまとめる。 */}
        <ResultHero
          label={
            acquisition
              ? isEnglish
                ? `${acquisition.sharerName}’s personality type:`
                : isKorean
                  ? `${acquisition.sharerName}님의 성격 유형:`
                  : isIndonesian
                    ? `Tipe kepribadian ${acquisition.sharerName}:`
                  : `${acquisition.sharerName}さんの性格タイプ:`
              : isEnglish
                ? "Your personality type:"
                : isKorean
                  ? KO_ME_COPY.heroLabel
                  : isIndonesian
                    ? "Tipe kepribadian Anda:"
                  : "あなたの性格タイプ:"
          }
          essence={displayEssence}
          scores={stored}
          heroBg={heroBg}
          codeTint={codeTint}
          imageSrc={displayCharacterImage}
          fullBleedImageSrc={resultUpgradeReady ? displayCharacterImage : undefined}
          alt={resultUpgradeReady ? resultUpgrade.personalized_type_name : dispName}
          name={dispName}
          description={
            resultUpgradeReady
              ? resultUpgrade.personalized_intro
              : personalize(dispDesc)
          }
          heroPullClass={heroPullClass}
          jobSlot={
            acquisition
              ? undefined
              : {
                  animal: animalName,
                  job: displayJob,
                  friendCount: friendEvalCount,
                  threshold: JOB_FRIEND_THRESHOLD,
                }
          }
          locale={locale}
        />
        {/* 斜めに切れたヒーローから本文へつなぐスクロール誘導。背景は塗らず、
            ページの薄グレー (ラッパー) をそのまま見せる (2026-08-26)。 */}
        <div className="relative mx-[calc(50%-50vw)] w-screen pb-1 pt-4 md:pt-2">
          <div className="mx-auto flex max-w-[1080px] flex-col items-center px-4 text-center md:px-8">
            {resultUpgradeReady && (
              <p className="mb-2 text-xs font-medium text-[#2E2E5C]/75 motion-safe:animate-pulse">
                {isEnglish
                  ? "Your personality results have been updated!"
                  : isKorean
                    ? "진단 결과 내용이 달라졌어요!"
                    : isIndonesian
                      ? "Isi hasil tesmu sudah diperbarui!"
                      : "診断結果の内容が変わっているよ！"}
              </p>
            )}
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#2B2A6B"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="animate-bounce opacity-60"
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </div>
        </div>

        {/* 右下フローティングの「キャラをシェア」(CharacterShareButton) は
            2026-07-13 指示で撤去 (アンロックバーのシェア導線に集約)。 */}

        {/* ===== 章① 自分が見た自分 =====
            章見出し「{animal}のトリセツ」は撤去 (キャラ名はトップバー h1 へ移設)。
            キャラ画像の直後、各パートのキャッチー小見出し (heading) から本文が直接始まる。
            aria-labelledby は最初のパート見出し (id=chapter-self) を参照する。 */}
        {/* ===== ① 基本特性 + 五つの性格傾向 =====
            基本特性 → 挿絵 → 五つの性格傾向 → 基本特性の続き、の旧構成。 */}
        <section
          aria-label={isEnglish ? "How you see yourself" : isKorean ? KO_ME_COPY.selfAriaLabel : isIndonesian ? "Cara Anda melihat diri sendiri" : "自分が見た自分"}
          className="mb-10"
        >
          {(() => {
            const paragraphs = upgradedSelfSections
              ? upgradedSelfSections.overview.body.split("\n\n")
              : sections[0]
                ? sections[0].body.split("\n\n")
                : [];
            const introImage = sceneImage("normal1");
            const imageAfter = Math.max(0, Math.floor(paragraphs.length / 2) - 1);
            const beforeGraph = paragraphs.slice(0, imageAfter + 1);
            const afterGraph = paragraphs.slice(imageAfter + 1);
            const paraClass =
              "body-gothic text-[#1A1A1A] font-normal text-[17px] leading-[1.4] mb-4 last:mb-0";
            return (
              <>
                {beforeGraph.length > 0 && (
                  <section className="mb-14">
                    <div className="px-1 pb-1">
                      {upgradedSelfSections && (
                        <h2 className="mb-4 text-[25px] font-black leading-tight text-[#2E2E5C] md:text-[30px]">
                          {upgradedSelfSections.overview.title}
                        </h2>
                      )}
                      {beforeGraph.map((para, pIdx) => (
                        <p key={`intro-${pIdx}`} className={paraClass}>
                          {para}
                        </p>
                      ))}
                      {introImage && (
                        <SmoothImage
                          src={introImage}
                          alt=""
                          width={960}
                          height={640}
                          sizes="(min-width: 832px) 760px, (min-width: 768px) calc(100vw - 72px), (min-width: 600px) 560px, calc(100vw - 40px)"
                          className="mx-auto mt-8 h-auto w-full max-w-[560px] md:max-w-[760px]"
                        />
                      )}
                    </div>
                  </section>
                )}
                <div className="mb-14 mt-4">
                  {/* 公開タイプページ (/preview/[typeId]) では「五つの性格傾向」を出さない (2026-12-07 本人指示)。 */}
                  {!publicPreview && (
                  <BigFiveDivergingBars
                    scores={stored}
                    facetWeighted
                    title={
                      isEnglish
                        ? "Your personality across five dimensions"
                        : isKorean
                          ? KO_ME_COPY.bigFiveTitle
                          : isIndonesian
                            ? "Kepribadian Anda dalam lima dimensi"
                          : "五つの性格傾向"
                    }
                    number="1"
                    locale={locale}
                    footer={
                      !acquisition ? (
                        <div className="flex flex-wrap items-center justify-end gap-3">
                          <ShareModalOpenButton
                            label={isEnglish ? "Share" : isKorean ? "공유" : isIndonesian ? "Bagikan" : "シェア"}
                            iconOnly
                          />
                          {/* 友達診断への導線ピル。本人閲覧時のみ。 */}
                          {(isOwnedResult ||
                            (process.env.NODE_ENV === "development" &&
                              previewType !== null)) && (
                              <Link
                                href={withTakoEntry(`${localePrefix}/tako/${encodeURIComponent(token)}`, "me_pill")}
                                // 入口ごとにURLが違う (?from=) ため、先読みもリンクの数だけ別々に走る。
                                // 上部の固定ヘッダーの先読みだけ残し、ここでは止める (押したときに読み込む)。
                                prefetch={false}
                                className="inline-flex items-center gap-2 rounded-full border border-[#E3E6F5] bg-white px-6 py-3 text-[14px] font-black text-[#2E2E5C] shadow-[0_1px_4px_rgba(46,46,92,0.08)] transition-colors hover:bg-[#F4F4FE]"
                              >
                                <svg
                                  width="17"
                                  height="17"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  aria-hidden="true"
                                >
                                  <circle cx="9" cy="8" r="3.2" stroke="currentColor" strokeWidth="2" />
                                  <path d="M3.5 19.5c0-3 2.5-5 5.5-5s5.5 2 5.5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                                  <path d="M16 5.5a3.2 3.2 0 0 1 0 6.2M17.5 14.6c2 .6 3.5 2.4 3.5 4.9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                                </svg>
                                {isEnglish
                                  ? "Compare with your friends"
                                  : isKorean
                                    ? "친구 답변과 비교하기"
                                    : isIndonesian
                                      ? "Bandingkan dengan teman"
                                    : "友達と答え合わせ"}
                              </Link>
                          )}
                        </div>
                      ) : undefined
                    }
                  />
                  )}
                  {afterGraph.length > 0 && (
                    <div className={publicPreview ? "px-1 pb-1" : "mt-8 px-1 pb-1"}>
                      {afterGraph.map((para, pIdx) => (
                        <p key={`intro-after-${pIdx}`} className={paraClass}>
                          {para}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </>
            );
          })()}
        </section>

        {/* 公開タイプページは「自分が見た自分」の本文のあと、すぐ「無料で性格診断をする」へ。恋愛傾向以下の章は出さない (2026-12-07 本人指示)。 */}
        {!publicPreview && (
        <>
        {/* ===== ② 恋愛傾向 / ③ キャリア傾向 =====
            2026-07-14 指示: 「アナタの深掘り」の親見出しを廃止し、各カテゴリを章に昇格。
            「みんなの目」(他己) は /tako へ移設。 */}
        <div className="mt-16">
          <DeepDiveSections
            number={String(2 - chapterOffset)}
            sections={deepDiveSections}
            hideLocked={Boolean(acquisition) || publicPreview}
            locale={locale}
            lockStyle={lockStyle}
            readProgress={trackReadProgress ? { ownerToken: readProgressToken } : undefined}
            sceneImages={{
              love: sceneImage("love"),
              career: sceneImage("work"),
              growth: sceneImage("school"),
            }}
            loveFooter={unmeiPromoCard ?? undefined}
          />
        </div>

        {/* ===== ④ もしもの時のアナタ (エンタメ章 / 2026-07-26 指示で友達から見たあなたの前へ) =====
            スコア由来のルールベースであるあるシーンの反応を出す。無料シーンは
            シェアの燃料、隠しシーンは課金ゲート (moshimo-resolve がフェイルクローズ)。 */}
        <section className="mt-16">
          {trackReadProgress && (
            <ResultReadMarker chapter="moshimo" ownerToken={readProgressToken} />
          )}
          <div className="mb-4 flex items-center gap-3">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border-[3px] border-[#2E2E5C] text-lg font-black text-[#2E2E5C]"
            >
              {4 - chapterOffset}
            </span>
            <h2 className="text-[30px] font-black leading-tight text-[#2E2E5C] md:text-[36px]">
              {isEnglish
                ? acquisition
                  ? `${acquisition.sharerName} in everyday moments`
                  : "You in everyday moments"
                  : isKorean
                    ? acquisition
                      ? `이런 상황에서 드러나는 ${acquisition.sharerName}님의 모습`
                      : "이런 상황에서 드러나는 나의 모습"
                    : isIndonesian
                      ? acquisition
                        ? `${acquisition.sharerName} dalam berbagai situasi`
                        : "Diri Anda dalam berbagai situasi"
                  : personalize("もしもの時のあなた")}
            </h2>
          </div>
          {/* 章の挿絵 (グループ別のフェルトイラスト。sceneImage("moshimo") が
                land/sky/sea/unknown_moshimo.webp を解決。他章のシーン挿絵と同じ組版) */}
          {sceneImage("moshimo") && (
            <SmoothImage
              src={sceneImage("moshimo")!}
              alt=""
              width={960}
              height={640}
              sizes="(min-width: 768px) 680px, (min-width: 552px) 520px, calc(100vw - 32px)"
              className="mx-auto -mt-1 mb-2 h-auto w-full max-w-[520px] md:-mt-1 md:mb-3 md:max-w-[680px]"
            />
          )}
          {upgradedSelfSections && (
            <div className="mb-8 px-1">
              <h3 className="mb-3 text-[21px] font-black leading-tight text-[#2E2E5C] md:text-[24px]">
                {upgradedSelfSections.everyday.title}
              </h3>
              {upgradedSelfSections.everyday.body.split("\n\n").map((para, index) => (
                <p
                  key={`upgraded-everyday-${index}`}
                  className="body-gothic mb-4 text-[17px] font-normal leading-[1.4] text-[#1A1A1A] last:mb-0"
                >
                  {para}
                </p>
              ))}
            </div>
          )}
          <MoshimoScenes
            // 獲得モードは無料シーンのみ (課金シーンは鍵チップごと出さない) + 名前置換。
            // 公開プレビューも同様に無料シーンのみ (解除カードの課金CTAを出さない)。
            scenes={
              acquisition
                ? moshimoScenes
                    .filter((s) => !s.locked)
                    .map((s) => ({
                      ...s,
                      title: personalize(s.title),
                      body: personalize(s.body),
                    }))
                : publicPreview
                  ? moshimoScenes.filter((s) => !s.locked)
                  : moshimoScenes
            }
            locale={locale}
            lockStyle={lockStyle}
          />
        </section>

        {/* ¥499購入後アップセルカード (2枚目): ④もしもの時のあなたを
            読み終えた区切りで、⑤友達から見たあなたへ進む前にも再提示する。 */}
        {showResultUpgradePlaceholder && unmeiPromoCard && (
          <div className="mt-16">{unmeiPromoCard}</div>
        )}

        {/* ===== ⑤ 友達から見たあなた (16P 風ロックティーザー) =====
            ぼかしたダミーバーの上に「今すぐロックを解除」カードを重ね、
            自己診断＋PDFへの導線だけをカード内に置く。
            他己パートの本体は /tako/[token]。 */}
        <section className="mt-16">
          {trackReadProgress && (
            <ResultReadMarker chapter="friends" ownerToken={readProgressToken} />
          )}
          <div className="mb-4 flex items-center gap-3">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border-[3px] border-[#2E2E5C] text-lg font-black text-[#2E2E5C]"
            >
              {5 - chapterOffset}
            </span>
            <h2 className="text-[30px] font-black leading-tight text-[#2E2E5C] md:text-[36px]">
              {isEnglish
                ? acquisition
                  ? `${acquisition.sharerName} through their friends’ eyes`
                  : "You through your friends’ eyes"
                  : isKorean
                    ? acquisition
                      ? `친구가 보는 ${acquisition.sharerName}님`
                      : KO_ME_COPY.friendSectionTitle
                    : isIndonesian
                      ? acquisition
                        ? `${acquisition.sharerName} dari sudut pandang teman`
                        : "Anda dari sudut pandang teman"
                  : personalize("友達から見たあなた")}
            </h2>
          </div>

          {/* 階段UI (1人=予兆/3人=第二部/5人=完成) は 2026-07-18 に撤去。
              2026-08-01 現在、自己診断ページの完全解放は課金のみ。 */}
          {/* 第二部本体。無料ブロック (武器/好かれやすい) は未解放でも本物を表示し、
              🔒ブロック (嫌われやすい/関係別) だけ未解放時はぼかし+解除カードになる。
              出し分けは PartTwoSections 内 (data の null 判定)。 */}
          {(() => {
            // 未解放時は自己診断＋PDFへの課金導線だけを表示する。
            // 見た目は恋愛ロックと同じ、ぼかし中央のコンパクトなカードに揃える。
            // 獲得モードはロックUI自体を出さない (hideLocked) ためカードも組まない。
            const lockCard =
              partTwoUnlocked || acquisition || publicPreview ? undefined : (
              <div className="result-themed-lock-card relative w-[84%] max-w-[320px] rounded-xl border border-[#E3E6F5] border-t-[3px] border-t-[#5B5BEF] bg-white/95 px-4 pb-5 pt-7 text-center shadow-[0_12px_36px_rgba(46,46,92,0.18)] backdrop-blur-sm md:w-full md:max-w-[420px] md:px-6 md:pb-9 md:pt-10">
                <span className="result-themed-lock-badge absolute -top-4 left-1/2 flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full bg-[#5B5BEF] text-white">
                  <LockBadgeGlyph style={lockGift ? "gift" : "lock"} size={14} />
                </span>
                <p className="mb-2 text-[16px] font-black text-[#2E2E5C] md:text-[19px]">
                  {isEnglish ? "Unlock now" : isKorean ? KO_ME_COPY.unlockNow : isIndonesian ? "Buka sekarang" : lockGift ? <LockGiftTitle /> : lockHybrid ? <LockUnlockTitle /> : "今すぐロックを解除"}
                </p>
                <p className="mb-4 text-[11px] font-bold leading-[1.55] text-[#2E2E5C]/65 md:mb-6 md:text-[13px] md:leading-relaxed">
                  {isEnglish ? (
                    <>Unlock the Complete Edition to see what your friends may misunderstand about you.</>
                  ) : isKorean ? (
                    KO_ME_COPY.friendLockDescription
                  ) : isIndonesian ? (
                    <>Buka Edisi Lengkap untuk melihat bagian diri yang mungkin disalahpahami oleh teman.</>
                  ) : lockGift ? (
                    <LockGiftBody source={"friend_dislike_card"} />
                  ) : (
                    <>
                      ここから先には、友達から<span className="inline-block">誤解されやすいポイントが書かれています。</span>
                    </>
                  )}
                </p>
                <PaywallScrollButton
                  source="friend_dislike_card"
                  className="result-themed-cta flex w-full items-center justify-center rounded-full bg-[#5B5BEF] px-4 py-2.5 text-[12px] font-black text-white shadow-[0_4px_0_#3d3dc4] transition-all hover:translate-y-0.5 hover:shadow-[0_2px_0_#3d3dc4] md:px-6 md:py-3 md:text-[13px]"
                >
                  {isEnglish ? "See the complete result" : isKorean ? KO_ME_COPY.accessNow : isIndonesian ? "Lihat hasil lengkap" : lockGift ? LOCK_GIFT_CTA : lockHybrid ? UNLOCK_GIFT_CTA : "今すぐアクセス"}
                </PaywallScrollButton>
              </div>
            );
            return (
              <PartTwoSections
                data={partTwo}
                lockCard={lockCard}
                hideLocked={Boolean(acquisition) || publicPreview}
                subjectName={acquisition?.sharerName}
                lockStyle={lockStyle}
                locale={locale}
              />
            );
          })()}

          {/* 結果ページの招待カード (ResultInviteCard) を、半分の人はこの章を読み終えたところで出す
              目印 (2026-12-01〜、lib/result-invite-card-timing.ts)。見た目は変えない。 */}
          <span
            id={RESULT_INVITE_CARD_FRIENDS_ANCHOR_ID}
            aria-hidden="true"
            className="block h-px w-full"
          />
        </section>

        {/* 運命の設計図カード (2枚目): ⑤友達から見たあなた と ⑥注意点 の間にも
            同じものを置く (2026-07-26 指示)。 */}
        {showUnmeiPromo && unmeiPromoCard && (
          <div className="mt-16">{unmeiPromoCard}</div>
        )}

        {/* ここまで読み進めたら、下部ナビの吹き出し「友達診断はここから！」をもう一度出す。 */}
        {isOwnedResult && <TakoBubbleReplayTrigger />}

        {/* ===== ⑥ あなたの注意点 (① 五つの性格傾向 と同じ 16P 風スタイル) =====
            2026-07-14 指示: 友達から見たあなた の後ろに配置。 */}
        {sections[1] &&
          (() => {
            const paragraphs = upgradedSelfSections
              ? upgradedSelfSections.caution.body.split("\n\n")
              : sections[1].body.split("\n\n");
            // 未解放時は先頭1段落のみ無料。日本版・韓国版で同じ境界にする。
            //   1段落目は「〜ありませんか。」で終わるフック、2段落目は「それから、」
            //   始まりの続き物なので、この境界で切ると自然なクリフハンガーになる。
            //   獲得モード/公開プレビューは課金コンテンツを無いものとして扱う
            //   (無料ぶんだけ表示しロックUIは出さない。⑤やシーン別と同じ扱い)。
            const cautionAllVisible = partTwoUnlocked;
            const visibleParagraphs = cautionAllVisible
              ? paragraphs
              : paragraphs.slice(0, 1);
            const showCautionLock =
              !cautionAllVisible &&
              paragraphs.length > 1 &&
              !acquisition &&
              !publicPreview;
            // 「残りの注意点と対処法」のタイプ別6項目 (日本語のみ)。ロック中に敷いている見本
            // (下のデコイ) と同じ見出し。解放済みのときだけ解決する (フェイルクローズ)。
            const cautionCopingItems =
              cautionAllVisible && locale === "ja"
                ? cautionCopingItemsFor(t32)
                : undefined;
            return (
              <section
                className={`mt-16 ${publicPreview ? "mb-0" : "mb-14"}`}
              >
                {trackReadProgress && (
                  <ResultReadMarker chapter="caution" ownerToken={readProgressToken} />
                )}
                <div className="mb-4 flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border-[3px] border-[#2E2E5C] text-lg font-black text-[#2E2E5C]"
                  >
                    {6 - chapterOffset}
                  </span>
                  <h2 className="text-[30px] font-black leading-tight text-[#2E2E5C] md:text-[36px]">
                    {isEnglish
                      ? acquisition
                        ? `How to handle ${acquisition.sharerName} with care`
                        : "Handle with care"
                      : isKorean
                        ? acquisition
                          ? `${acquisition.sharerName}님이 조심하면 좋을 점`
                          : KO_ME_COPY.cautionTitle
                        : isIndonesian
                          ? acquisition
                            ? `Hal yang perlu diperhatikan tentang ${acquisition.sharerName}`
                            : "Hal yang perlu Anda perhatikan"
                        : personalize("あなたの注意点")}
                  </h2>
                </div>
                {/* 挿絵 normal2: タイトル直下 (本文の前) に表示 */}
                {sceneImage("normal2") && (
                  <SmoothImage
                    src={sceneImage("normal2")!}
                    alt=""
                    width={960}
                    height={640}
                    sizes="(min-width: 824px) 760px, (min-width: 768px) calc(100vw - 64px), (min-width: 592px) 560px, calc(100vw - 32px)"
                    className="mx-auto mb-6 h-auto w-full max-w-[560px] md:max-w-[760px]"
                  />
                )}
                <div className="px-1 pb-1">
                  {upgradedSelfSections && (
                    <h3 className="mb-3 text-[21px] font-black leading-tight text-[#2E2E5C] md:text-[24px]">
                      {upgradedSelfSections.caution.title}
                    </h3>
                  )}
                  {visibleParagraphs.map((para, pIdx) => (
                    <p
                      key={`caution-${pIdx}`}
                      className="body-gothic text-[#1A1A1A] font-normal text-[17px] leading-[1.4] mb-4 last:mb-0"
                    >
                      {para}
                    </p>
                  ))}
                </div>
                {/* シーン別の注意点。解放済みは本文 (2026-07-15 投入)、未解放はロック
                    ティザー (本文はサーバで解決していない。フェイルクローズ)。 */}
                {partTwo.sceneCautions ? (
                  <SceneCautionList
                    items={partTwo.sceneCautions}
                    locale={locale}
                  />
                ) : acquisition || publicPreview ? null : (
                  // 獲得モード/公開プレビューではロックティザーも出さない
                  // (課金コンテンツは無いものとして扱う)
                  <SceneCautionTeaser locale={locale} lockStyle={lockStyle} />
                )}
                {/* 解放後の「残りの注意点と対処法」。ロック中に見えていた6つの見出しに、
                    タイプ別の答えを並べる (見出しのスタイルはロック時と同じ)。
                    獲得モード (/share) は未解放扱いなので、ここは出ない。 */}
                {cautionCopingItems && (
                  <div className="mt-10 px-1">
                    <h3 className="mb-3 text-[20px] font-black text-[#2E2E5C]">
                      残りの注意点と対処法
                    </h3>
                    <ResultItemGrid items={cautionCopingItems} />
                  </div>
                )}
                {/* 続きの注意点 (2段落目以降) のロック。本文はレンダリングすらしない
                    (フェイルクローズ)。⑤嫌われやすい性格と同じ見せ方: 枠なしの
                    デコイ本文をスマホ1カラム・PC2カラムでぼかして敷き、中央に解除カードを
                    重ねる。デコイは全ユーザー共通で実本文とは無関係。 */}
                {showCautionLock && (
                  <div className="mt-10 px-1">
                    {/* 見出しはシーン別の注意点と同スタイル (ぼかしの外に置く)。 */}
                    <h3 className="mb-3 text-[20px] font-black text-[#2E2E5C]">
                      {isEnglish ? "More patterns and practical guidance" : isKorean ? "남은 주의점과 대처법" : isIndonesian ? "Pola lain dan panduan praktis" : "残りの注意点と対処法"}
                    </h3>
                    <div className="relative">
                    {locale === "ja" ? (
                      /* 日本語: 課金後と同じ形・同じ量の見本 (見出し + 結論の一行 + 本文)。 */
                      <div
                        aria-hidden="true"
                        className="pointer-events-none select-none px-1 py-2 opacity-60 blur-[3px]"
                      >
                        <ResultItemGrid items={CAUTION_COPING_DECOY_ITEMS} />
                      </div>
                    ) : (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none grid select-none grid-cols-1 gap-x-10 gap-y-4 px-1 py-2 blur-[3px] md:grid-cols-2"
                      >
                        {(isEnglish
                          ? [
                              { title: "When you take on too much", body: "Notice the first signal that your capacity is running low." },
                              { title: "When your standards become pressure", body: "Separate what truly matters from what only feels urgent." },
                              { title: "When you need to say no", body: "A clear boundary can protect a relationship better than silent resentment." },
                              { title: "When you need support", body: "Ask for one specific kind of help before the situation becomes heavy." },
                              { title: "When you put yourself last", body: "Reserve time for recovery before the rest of the calendar fills it." },
                              { title: "When care loses its balance", body: "Give your closest relationships the same attention you offer everyone else." },
                            ]
                          : isKorean
                          ? [
                              { title: "혼자 너무 많이 떠안지 않는 법", body: "전부 혼자 짊어지기 전에 한 가지만 다른 사람에게 맡기는 연습부터 시작해요." },
                              { title: "‘내가 해야 해’를 다시 보는 법", body: "맡은 역할을 세어 보고 정말 나 아니면 안 되는 일만 남겨요." },
                              { title: "지치기 전 신호를 찾는 법", body: "한계에 닿기 조금 전에 나타나는 신호를 미리 정해 두는 것이 요령이에요." },
                              { title: "관계를 해치지 않고 거절하는 법", body: "어색해지지 않게 ‘오늘은 어려워요’라고 전하는 방법이 있어요." },
                              { title: "나를 뒤로 미루지 않는 요령", body: "일정의 맨 앞에 나를 위한 시간을 먼저 넣어 두세요." },
                              { title: "다정함을 나누는 방향 바로잡기", body: "다른 사람을 챙기느라 가까운 사람에게 소홀해지지는 않았는지 돌아봐요." },
                            ]
                          : isIndonesian
                          ? [
                              { title: "Saat Anda mengambil terlalu banyak tanggung jawab", body: "Kenali tanda pertama bahwa kapasitas Anda mulai menipis." },
                              { title: "Saat standar berubah menjadi tekanan", body: "Pisahkan hal yang benar-benar penting dari yang hanya terasa mendesak." },
                              { title: "Saat Anda perlu berkata tidak", body: "Batas yang jelas dapat melindungi hubungan lebih baik daripada rasa kesal yang dipendam." },
                              { title: "Saat Anda membutuhkan dukungan", body: "Mintalah satu bentuk bantuan yang spesifik sebelum keadaan terasa terlalu berat." },
                              { title: "Saat Anda selalu menaruh diri terakhir", body: "Sisihkan waktu untuk pulih sebelum kalender kembali penuh." },
                              { title: "Saat perhatian kehilangan keseimbangan", body: "Berikan hubungan terdekat perhatian yang sama seperti yang Anda berikan kepada orang lain." },
                            ]
                          : []
                        ).map((decoy) => (
                          <div key={decoy.title}>
                            <p className="mb-1 text-[16px] font-black text-[#2E2E5C]/55">
                              {decoy.title}
                            </p>
                            <p className="body-gothic text-[15px] leading-[1.55] text-[#1A1A1A]/45">
                              {decoy.body}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="absolute inset-0 flex items-center justify-center px-4">
                      <div className="result-themed-lock-card relative w-[84%] max-w-[320px] rounded-xl border border-[#E3E6F5] border-t-[3px] border-t-[#5B5BEF] bg-white/95 px-4 pb-5 pt-7 text-center shadow-[0_12px_36px_rgba(46,46,92,0.18)] backdrop-blur-sm md:w-full md:max-w-[420px] md:px-6 md:pb-9 md:pt-10">
                        <span className="result-themed-lock-badge absolute -top-4 left-1/2 flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full bg-[#5B5BEF] text-white">
                          <LockBadgeGlyph style={lockGift ? "gift" : "lock"} size={14} />
                        </span>
                        <p className="mb-2 text-[16px] font-black text-[#2E2E5C] md:text-[19px]">
                          {isEnglish ? "Unlock now" : isKorean ? "지금 잠금 해제" : isIndonesian ? "Buka sekarang" : lockGift ? <LockGiftTitle /> : lockHybrid ? <LockUnlockTitle /> : "今すぐロックを解除"}
                        </p>
                        <p className="mb-4 text-[11px] font-bold leading-[1.55] text-[#2E2E5C]/65 md:mb-6 md:text-[13px] md:leading-relaxed">
                          {lockGift ? (
                            <LockGiftBody source={"caution_lock_card"} />
                          ) : (
                            <>
                          {isEnglish ? "Unlock the remaining guidance " : isKorean ? "여기서부터는" : isIndonesian ? "Buka panduan lainnya " : "ここから先には、"}
                          <br className="md:hidden" />
                          {isEnglish ? "and complete your personal manual." : isKorean ? " 남은 주의점과 대처법이 담겨 있어요." : isIndonesian ? "dan lengkapi panduan pribadi Anda." : "残りの注意点と対処法が書かれています。"}
                            </>
                          )}
                        </p>
                        <PaywallScrollButton
                          source="caution_lock_card"
                          className="result-themed-cta flex w-full items-center justify-center rounded-full bg-[#5B5BEF] px-4 py-2.5 text-[12px] font-black text-white shadow-[0_4px_0_#3d3dc4] transition-all hover:translate-y-0.5 hover:shadow-[0_2px_0_#3d3dc4] md:px-6 md:py-3 md:text-[13px]"
                        >
                          {isEnglish ? "See the complete result" : isKorean ? "지금 확인하기" : isIndonesian ? "Lihat hasil lengkap" : lockGift ? LOCK_GIFT_CTA : lockHybrid ? UNLOCK_GIFT_CTA : "今すぐアクセス"}
                        </PaywallScrollButton>
                      </div>
                    </div>
                    </div>
                  </div>
                )}
              </section>
            );
          })()}

        {/* ===== ⑦ 114万人の中のあなた。購入者は全文、未購入の人は出し分けで冒頭と鍵 (lib/bigdata-lock-test.ts) ===== */}
        {bigDataReport && (
          <section className="mb-14 mt-16">
            <BigDataReport report={bigDataReport} chapterNumber={7 - chapterOffset} />
          </section>
        )}
        {bigDataLockedReport && (
          <section className="mb-14 mt-16">
            <BigDataReport
              report={bigDataLockedReport}
              chapterNumber={7 - chapterOffset}
              locked
              lockSlot={
                <div className="mt-10 px-1">
                  <h3 className="mb-3 text-[20px] font-black text-[#2E2E5C]">
                    あなたのめずらしい強みと、114万人の中での位置
                  </h3>
                  <div className="relative">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none grid select-none grid-cols-1 gap-x-10 gap-y-5 px-1 py-2 opacity-60 blur-[3px] md:grid-cols-2"
                    >
                      {BIGDATA_LOCK_DECOY_ITEMS.map(({ title, body }) => (
                        <div key={title}>
                          <p className="mb-1.5 text-[17px] font-black leading-[1.4] text-[#2E2E5C]">{title}</p>
                          <p className="body-gothic text-[15px] leading-[1.6] text-[#1A1A1A]">{body}</p>
                        </div>
                      ))}
                    </div>
                    <div className="absolute inset-0 flex items-center justify-center px-4">
                      <div className="result-themed-lock-card relative w-[84%] max-w-[320px] rounded-xl border border-[#E3E6F5] border-t-[3px] border-t-[#5B5BEF] bg-white/95 px-4 pb-5 pt-7 text-center shadow-[0_12px_36px_rgba(46,46,92,0.18)] backdrop-blur-sm md:w-full md:max-w-[420px] md:px-6 md:pb-9 md:pt-10">
                        <span className="result-themed-lock-badge absolute -top-4 left-1/2 flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full bg-[#5B5BEF] text-white">
                          <LockBadgeGlyph style={lockGift ? "gift" : "lock"} size={14} />
                        </span>
                        <p className="mb-2 text-[16px] font-black text-[#2E2E5C] md:text-[19px]">
                          {lockGift ? <LockGiftTitle /> : lockHybrid ? <LockUnlockTitle /> : "今すぐロックを解除"}
                        </p>
                        <p className="mb-4 text-[11px] font-bold leading-[1.55] text-[#2E2E5C]/65 md:mb-6 md:text-[13px] md:leading-relaxed">
                          {lockGift ? (
                            <LockGiftBody source={"bigdata_lock_card"} />
                          ) : (
                            <>
                              ここから先には、
                              <br className="md:hidden" />
                              あなたのめずらしい強みと114万人の中での位置が書かれています。
                            </>
                          )}
                        </p>
                        <PaywallScrollButton
                          source="bigdata_lock_card"
                          className="result-themed-cta flex w-full items-center justify-center rounded-full bg-[#5B5BEF] px-4 py-2.5 text-[12px] font-black text-white shadow-[0_4px_0_#3d3dc4] transition-all hover:translate-y-0.5 hover:shadow-[0_2px_0_#3d3dc4] md:px-6 md:py-3 md:text-[13px]"
                        >
                          {lockGift ? LOCK_GIFT_CTA : lockHybrid ? UNLOCK_GIFT_CTA : "今すぐアクセス"}
                        </PaywallScrollButton>
                      </div>
                    </div>
                  </div>
                </div>
              }
            />
          </section>
        )}

        </>
        )}

        {/* ===== 友達診断への導線。⑥注意点の直後・課金カードの手前に置く。
            無料ユーザーにも出す (2026-11-17。旧: 完全版の購入者だけ)。友達診断は1人目の結果が
            無料で見られるため、無料部分を読み終えた人の次の行き先として案内する。 ===== */}
        {(isOwnedResult ||
            (process.env.NODE_ENV === "development" && previewType !== null && !publicPreview)) && (
            // 余白: 直前の⑥は mb-14 (56px) を持ち、直後の課金カードは -mt-12 で48px食い込む。
            // 上は負のマージンで約36pxに、下はボタンと波線の間が約20pxになるように詰めている。
            <section className="-mt-5 mb-11">
              {trackReadProgress && (
                <ResultReadMarker chapter="end" ownerToken={readProgressToken} />
              )}
              <h2 className="mb-3 text-[22px] font-black leading-tight text-[#2E2E5C] md:text-[26px]">
                {isEnglish ? "Friend perspective" : isKorean ? "친구 진단" : isIndonesian ? "Penilaian teman" : "友達診断"}
              </h2>
              <p className="body-gothic mb-5 text-[15px] leading-[1.8] text-[#1A1A1A] md:text-[16px]">
                {isEnglish
                  ? "Invite friends or family, then compare how they see you with how you see yourself."
                  : isKorean
                  ? "친구나 가족에게 답을 받아 ‘주변이 바라본 나’와의 차이를 비교해 보세요."
                  : isIndonesian
                  ? "Undang teman atau keluarga, lalu bandingkan cara mereka melihat Anda dengan cara Anda melihat diri sendiri."
                  : "友達や家族に答えてもらって、「まわりから見たあなた」とのギャップを比べてみましょう。"}
              </p>
              <Link
                href={withTakoEntry(`${localePrefix}/tako/${encodeURIComponent(token)}`, "me_friend_section")}
                // 入口ごとにURLが違う (?from=) ため、先読みもリンクの数だけ別々に走る。
                // 上部の固定ヘッダーの先読みだけ残し、ここでは止める (押したときに読み込む)。
                prefetch={false}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#5B5BEF] px-6 py-3 text-[14px] font-black text-white shadow-[0_4px_0_#3d3dc4] transition-all hover:translate-y-0.5 hover:shadow-[0_2px_0_#3d3dc4]"
                style={resultActionButtonStyle}
              >
                {isEnglish ? "Invite a friend" : isKorean ? "친구에게 진단 부탁하기" : isIndonesian ? "Undang teman" : "友達に診断してもらう"}
                <span aria-hidden="true">→</span>
              </Link>
            </section>
          )}

        {/* ===== 獲得CTA (/share 経由 + 公開タイプ別LP): ボタンのみ (2026-07-26 指示でカード/コピーは撤去) ===== */}
        {acquisition && acquisitionDiagnosisHref ? (
          <div className="mt-16 mb-12 text-center">
            <ShareDiagnosisLink
              href={acquisitionDiagnosisHref}
              inviteCode={acquisition.inviteCode}
              source="share_bottom"
              className="inline-flex items-center gap-2 rounded-full bg-[#5B5BEF] px-8 py-4 text-[15px] font-bold text-white shadow-[0_4px_0_#3d3dc4] transition-all hover:translate-y-0.5 hover:shadow-[0_2px_0_#3d3dc4]"
              style={resultActionButtonStyle}
            >
              {isEnglish ? "Take the free test →" : isKorean ? "무료 성격 진단 시작하기 →" : isIndonesian ? "Ikuti tes gratis →" : "無料で性格診断をする →"}
            </ShareDiagnosisLink>
          </div>
        ) : publicPreview && locale === "ja" ? (
          // 日本語の公開タイプページは、本文のあとに「ここは初めてですか？」のカードを置く (2026-12-07 本人指示)。
          <div className="mt-10 mb-10 rounded-2xl border border-[#E3E6F5] bg-white px-6 py-8 text-center md:py-10">
            <p className="mb-5 text-[22px] font-black leading-tight text-[#2E2E5C] md:text-[26px]">
              ここは初めてですか？
            </p>
            <Link
              href={`${localePrefix}/diagnosis`}
              className="inline-flex items-center gap-2 rounded-full bg-[#5B5BEF] px-8 py-2.5 text-[15px] font-bold text-white shadow-[0_4px_0_#3d3dc4] transition-all hover:translate-y-0.5 hover:shadow-[0_2px_0_#3d3dc4]"
              style={resultActionButtonStyle}
            >
              テストを受ける →
            </Link>
            <p className="mt-5 text-[14px] text-[#54565D]">
              すでに結果をお持ちですか？{" "}
              <Link href="/login" className="font-bold text-[#2E2E5C] underline underline-offset-4">
                ログイン
              </Link>
            </p>
          </div>
        ) : publicPreview ? (
          <div className="mt-6 mb-8 text-center">
            <Link
              href={`${localePrefix}/diagnosis`}
              className="inline-flex items-center gap-2 rounded-full bg-[#5B5BEF] px-8 py-4 text-[15px] font-bold text-white shadow-[0_4px_0_#3d3dc4] transition-all hover:translate-y-0.5 hover:shadow-[0_2px_0_#3d3dc4]"
              style={resultActionButtonStyle}
            >
              {isEnglish ? "Take the free test →" : isKorean ? "무료 성격 진단 시작하기 →" : isIndonesian ? "Ikuti tes gratis →" : "無料で性格診断をする →"}
            </Link>
          </div>
        ) : null}

        {/* ページ末尾のリンク類 (トップに戻る / ログイン / Visitor CTA) は撤去。
            ナビゲーションはサイト共通フッター + ボトムナビに集約。 */}
      </div>
    </main>
    {/* ¥499購入後アップセルカード（3枚目）: 診断本文の読了後、
        「20万+」のシェアエリアへ進む前に白いフル幅の面で再提示する。 */}
    {showResultUpgradePlaceholder && unmeiPromoCard && (
      <div
        className="w-full px-4 py-14 md:px-8 md:py-16"
        style={{ backgroundColor: "#FFFFFF" }}
      >
        <div className="mx-auto max-w-[1080px]">{unmeiPromoCard}</div>
      </div>
    )}
    {/* 学生向けライト課金カード。第二部が未解放のときのみ表示する。 */}
    {/* 獲得モードは課金導線なし。公開プレビューはダミートークンを渡さず、
        未診断なら FullAccessCta の通常フローで診断へ送る。 */}
    {!partTwoUnlocked && !acquisition && (
      <>
        {/* 課金カード面は白帯 (上端ギザ)。解放後の末尾CTA帯と同じ見せ方で、
            グレー本文から白で切り替える (2026-08-26 指示)。
            日本語のタイプ紹介ページ (/preview/〇〇。他のタイプの見本を見る公開ページ) では出さない (2026-12-02 指示)。
            誰の結果か分からない見本の上に「あなたの結果」を売る値段つきのカードが出ていて、宝箱にもならず、
            最近はここからの購入も無かったため。他言語の見本ページは従来どおり。 */}
        {!(publicPreview && locale === "ja") && (
        <div
          className={
            publicPreview
              ? "pt-8 pb-8 [&>section]:pb-4 md:pt-10"
              : // スマホは上の余白を詰める (2026-11-17: 直前に友達診断の導線が入り、
                // 波線から課金カードまでが間延びして見えたため pt-8 → pt-3)。
                // pb-8: この帯は clipPath で切り抜いているので、帯の外にはみ出たカードの影が
                // 途中で切れて見えていた。影 (下へ約46px) が帯の中で消えるよう下に余白を足す (2026-12-06)。
                "-mt-12 pt-3 pb-8 [&>section]:pb-4 md:-mt-16 md:pt-10"
          }
          style={{ background: "#FFFFFF", clipPath: JAGGED_CLIP_TOP }}
        >
          <FullAccessPromoCard
            ownerToken={publicPreview ? undefined : token}
            imageSrc={sceneImage("work") ?? sceneImage("normal1") ?? dispImage}
            reportCharacterImageSrc={v3Image}
            imageAlt={dispName}
            group={resultGroup}
            locale={locale}
            noShadow
            benefitsBeforePrice
            opensTreasure
            previewMode={devTreasurePreview}
            // ローカルの見本表示: ?promoChest=card で従来のカード、未指定は宝箱（出し分けの両方を見る用）。
            previewChestArm={sp.promoChest === "card" ? "card" : "chest"}
          />
        </div>
        )}
        {/* ロックCTAはその場で松竹梅の商品カードを表示する。 */}
        <PaywallModal
          ownerToken={token}
          imageSrc={sceneImage("work") ?? sceneImage("normal1") ?? dispImage}
          reportCharacterImageSrc={v3Image}
          imageAlt={dispName}
          group={resultGroup}
          locale={locale}
          // 自己診断結果ページからの流入は、導線を問わず全て宝箱にする (2026-11-20 指示)。
          treasureEntry
          previewMode={devTreasurePreview}
        />
        {/* 一番下まで読んだ人に、友達診断ページと同じ招待カードを1回だけ開く (2026-11-23)。
            日本語・未課金・友達の回答がまだ無い本人だけ。出す条件の続きは ResultInviteCard 側。
            ローカルでは ?previewType=...&previewLock=1&inviteCard=1 で確認できる
            (inviteCardDelay=秒 で待ち時間を、inviteCardTiming=friends|end で出す時期の群を変えられる)。 */}
        {locale === "ja" &&
          (isOwnedResult
            ? Boolean(inviteCode) &&
              friendEvalCount === 0 &&
              !fullAccessPaid &&
              !premiumBundlePaid
            : process.env.NODE_ENV === "development" &&
              previewType !== null &&
              sp.inviteCard === "1") && (
            <ResultInviteCard
              ownerToken={token}
              inviteCode={inviteCode || "preview"}
              inviteUrl={resultInviteUrl}
              demoHref={resultInviteDemoHref}
              previewMode={!isOwnedResult}
              previewDelayMs={
                !isOwnedResult && typeof sp.inviteCardDelay === "string"
                  ? Math.max(0, Number(sp.inviteCardDelay) || 0) * 1000
                  : undefined
              }
              // ローカル確認用: &inviteCardTiming=friends|end で出す時期の群を決め打ちする。
              previewTiming={
                !isOwnedResult && isResultInviteCardTiming(sp.inviteCardTiming)
                  ? sp.inviteCardTiming
                  : undefined
              }
            />
          )}
      </>
    )}
    {/* 結果を読み終えた人向けの末尾CTA帯 (シェア帯直上)。16P の「テストを再度受ける」
        帯参考 (2026-08-26 指示): ギザギザ縁のグレー帯にフル幅ボタンを縦積みする。
        主 (金) = Alice チャット起動・副 (白枠) = 再診断。 */}
    {showUnmeiPromo && (
      // 下余白なし: 直下の波形シェア帯と密着させる (隙間があると切れ目が
      // 二重に見える・2026-08-26 指摘)。
      <div>
        <div
          className="w-full px-5 pb-10 pt-10"
          style={{ background: "#FFFFFF", clipPath: JAGGED_CLIP_TOP }}
        >
          <div className="mx-auto flex w-full max-w-[560px] flex-col gap-3">
            <MeUnmeiChatLauncher
              ownerToken={previewType ? null : token}
              locale={locale}
              product={unmeiPurchaseProduct}
              previewMode={Boolean(previewType)}
              source="me_bottom_cta"
              className="flex w-full items-center justify-center gap-2.5 rounded-full px-6 py-3.5 text-[15px] font-black text-white transition-transform hover:translate-y-0.5 md:text-[16px]"
              style={resultActionButtonStyle}
            >
              {isEnglish ? "Answer Alice’s questions" : isKorean ? "Alice의 질문에 답하기" : isIndonesian ? "Jawab pertanyaan Alice" : "Aliceの質問に答える"}
              <span aria-hidden="true" className="text-lg font-medium">
                →
              </span>
            </MeUnmeiChatLauncher>
            {(isOwnedResult ||
              (process.env.NODE_ENV === "development" &&
                previewType !== null)) && (
              <Link
                href={isEnglish ? "/en/diagnosis" : isKorean ? "/ko/diagnosis" : isIndonesian ? "/id/diagnosis" : "/diagnosis"}
                className="flex w-full items-center justify-center gap-2.5 rounded-full border border-[#D6D9E6] bg-white px-6 py-3.5 text-[15px] font-black text-[#2E2E5C] transition-colors hover:bg-[#FDFDFE] md:text-[16px]"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                  <path d="M21 3v6h-6" />
                </svg>
                {isEnglish ? "Retake the main test" : isKorean ? "성격 진단 다시 하기" : isIndonesian ? "Ulangi tes utama" : "メインテストを再度受ける"}
              </Link>
            )}
          </div>
        </div>
      </div>
    )}
    {/* 16Personalities の結果評価を参考にした末尾の5段階評価 (2026-12-07)。
        計測イベントは result_accuracy_rated。 */}
    {(isOwnedResult ||
      (process.env.NODE_ENV === "development" && previewType && !publicPreview && !acquisition)) && (
      <div className="w-full bg-white px-5 pb-12 pt-2">
        <ResultAccuracyRating
          userId={isOwnedResult ? (user.id as string) : null}
          typeId={deepDiveTypeId}
          fullCode={stored.fullCode ?? null}
          locale={locale}
        />
      </div>
    )}
    </div>
    {(isOwnedResult ||
      (process.env.NODE_ENV === "development" && previewType && !publicPreview && !acquisition)) &&
      (locale === "ja" || isKorean) && (
      <ResetResultSection locale={isKorean ? "ko" : "ja"} />
    )}
    {/* 診断シェアバンド。獲得モードはCTA一点集中のため出さない。
        日本語のタイプ紹介ページは末尾の課金カード (白帯) を出さないので、上端のギザギザの切れ目から
        下地の白が線のように見える。上端をまっすぐにし、色も本文の背景 (RESULT_PAGE_BACKGROUND) と
        同じにして、本文からそのままつなげる (2026-12-02)。 */}
    {!acquisition && (
      <DiagnosisShareBand
        locale={locale}
        source="me_share_band"
        group={resultGroup}
        compact={publicPreview}
        flatTop={publicPreview && locale === "ja"}
        {...(publicPreview && locale === "ja" ? { background: RESULT_PAGE_BACKGROUND } : {})}
      />
    )}
    {/* サイト共通フッター (トップ / /types / /about と同じ)。ボトムナビの高さぶんは
        TopFooter 側ではなく余白で吸収されるため、そのまま置く。
        /me は直上に波形のシェア帯があり、フッター上端の直線が二重線に見えるため
        topBorder={false} で上端線を消す (他ページのフッターは据え置き)。 */}
    {isEnglish ? <EnSiteFooter topBorder={false} /> : isKorean ? <KoTopFooter topBorder={false} /> : <TopFooter topBorder={false} locale={isIndonesian ? "id" : "ja"} />}
    </>
  );
}

// Visitor 向け CTA (アナタのトリセツも作れます / 購入済みログイン) と「トップに戻る」は
// 2026-07-06 に撤去 (ナビはサイト共通フッター + ボトムナビに集約)。
