"use client";

// Phase 1.5-α Day 12-C3: /friend/[inviteCode] の Brand v2 + Koi 風リブランド
//
// スコープ:
//   - intro 画面: Koi キャラ風 (ステッカー + キャラ枠 + タイプ名 + コード + サブ特性 +
//     充実説明文 + フローティング CTA)
//   - scale 画面: Day 9 /diagnosis と同じ Brand v2 (lavender + sunYellow バー + 立体 CTA)
//   - message / error: 最低限の Brand v2 化
//   - complete 画面: 削除 → submit 成功時に router.push(/evaluate/sent/{perceptionId})
//     (Day 12-Polish-F で着地先を獲得エンジン /evaluate/sent に変更)
//
// 触らない (Day 12-C3 スコープ外):
//   - 評価ロジック本体 (lib/friend-questions-v2 / FRIEND_QUESTIONS_V2_*)
//   - /api/friend-answer/v2 (Phase 3-β 完成済)
//   - friend_perceptions スキーマ
//   - LikertScale コンポーネント (Day 9 で Brand v2 化済、再利用)
//   - 既存 components/FloatingCTABar (LP 用、別物)

import { isMotionReduced } from "@/lib/a11y-style";
import {
  Suspense,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { track, trackViaApi } from "@/lib/track";
import {
  FRIEND_WELCOME_TEST_VERSION,
  type FriendWelcomeGroup,
} from "@/lib/friend-welcome-test";
import {
  FRIEND_AFTER_SLIDES_TEST_VERSION,
  type FriendAfterSlidesGroup,
} from "@/lib/friend-after-slides-test";
import { FriendAfterAnswerLoader } from "@/components/friend/FriendAfterAnswerLoader";
import {
  FRIEND_QUESTIONS_V2_PAGE_1,
  FRIEND_QUESTIONS_V2_PAGE_2,
  FRIEND_QUESTIONS_V2_PAGE_3,
  type FriendQuestionV2,
} from "@/lib/friend-questions-v2";
import { LikertScale } from "@/components/diagnosis/LikertScale";
import { FriendWelcomeLoader } from "@/components/friend/FriendWelcomeLoader";
import { DiagnosisHero } from "@/components/diagnosis/DiagnosisHero";
import TopHeader from "@/components/top/TopHeader";
import TopFooter from "@/components/top/TopFooter";
import { ScrollHideHeader } from "@/components/ScrollHideHeader";
import {
  StickyCtaFooter,
  ctaPrimary,
  ctaSecondary,
} from "@/components/StickyCtaFooter";

// 自己診断ページ (diagnosis) と同じ質問下の主要 CTA スタイル。
const soraPrimary =
  "sora-cta rounded-full px-10 py-4 min-w-[180px] font-bold text-center block transition-all duration-150 hover:translate-y-px active:translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed";
import type { SixteenTypeId } from "@/lib/sixteen-types";
import type { ThirtyTwoTypeId } from "@/lib/thirty-two-types";
import type { AnswerValue } from "@/lib/types";
import type { AppResultLocale } from "@/i18n/result";
import { FRIEND_COPY, friendHeroStepsJa, friendQuestionText } from "@/i18n/friend";
import { phraseWrapJa } from "@/lib/ja-phrase";

// =========================================================================
// 状態管理
// =========================================================================
// Phase 1.5-α Day 12-Polish-B: name overlay 追加
//   現行フロー (2026-07-20 おまけ choice 廃止): scale (30問) → message → 送信
//   name はモーダル overlay として表示し、入力後すぐ submit() を呼ぶ。
// submitting フェーズ (回答作成中の待機ページ) は廃止。送信中はメッセージ画面のまま
// ボタンを「送信中...」表示にし、成功後はそのまま結果ページへ遷移する。
// welcome (2026-11-21、日本語版のみ): 質問の前に数秒だけ出す「ようこそ」画面。
// after (2026-12-02、日本語版の slides の群のみ): 保存が終わってから答え終えた画面へ移るまでの
//   短い待ち画面 (lib/friend-after-slides-test.ts)。
type Phase = "welcome" | "scale" | "message" | "after" | "error";

// 冒頭の画面の版。friend_landing_viewed に載せ、反映前後・版ごとに
// 「リンクを開いた → 回答を始めた」の割合を比べられるようにする。
const FRIEND_INTRO_VERSION = "welcome_v1";
// 「ようこそ」画面が消えるのにかける時間。globals.css の friend-welcome-leave と同じ長さにする。
const WELCOME_LEAVE_MS = 2000;

interface OwnerInfo {
  displayName: string | null;
  typeName: string | null;
  typeSubtitle: string | null;
  fullCode: string | null;
  modifierLabel: string | null;
  // Day 12-Polish-E: owner の 16 タイプ id (/me レイアウト流用版のキャラ/本文 lookup キー)
  sixteenTypeId: SixteenTypeId | null;
  // 32タイプ id (フラグ on 時の①本文 lookup 用。型名/画像は sixteenTypeId のまま)
  thirtyTwoTypeId: ThirtyTwoTypeId | null;
}

const EMPTY_OWNER_INFO: OwnerInfo = {
  displayName: null,
  typeName: null,
  typeSubtitle: null,
  fullCode: null,
  modifierLabel: null,
  sixteenTypeId: null,
  thirtyTwoTypeId: null,
};

const PREVIEW_OWNER_INFO: Record<AppResultLocale, OwnerInfo> = {
  ja: {
    ...EMPTY_OWNER_INFO,
    displayName: "みさき",
    sixteenTypeId: "sparkle-dolphin",
    thirtyTwoTypeId: "sparkle-dolphin__N",
  },
  ko: {
    ...EMPTY_OWNER_INFO,
    displayName: "지우",
    sixteenTypeId: "sparkle-dolphin",
    thirtyTwoTypeId: "sparkle-dolphin__N",
  },
  en: {
    ...EMPTY_OWNER_INFO,
    displayName: "Alex",
    sixteenTypeId: "sparkle-dolphin",
    thirtyTwoTypeId: "sparkle-dolphin__N",
  },
  id: {
    ...EMPTY_OWNER_INFO,
    displayName: "Alya",
    sixteenTypeId: "sparkle-dolphin",
    thirtyTwoTypeId: "sparkle-dolphin__N",
  },
};

// 1人で完結する友達診断 (2026-07-18): 30 問 = 10 問 × 3 ページ。
const SCALE_PAGES: FriendQuestionV2[][] = [
  FRIEND_QUESTIONS_V2_PAGE_1,
  FRIEND_QUESTIONS_V2_PAGE_2,
  FRIEND_QUESTIONS_V2_PAGE_3,
];

// prefers-reduced-motion 尊重 (自己診断 diagnosis/page.tsx と同挙動)。
// true のときオートスクロールを smooth ではなく auto (瞬間) にする。
// サイト内の「動きを抑える」(アクセシビリティスタイル) も同じ扱いにする。
function prefersReducedMotion(): boolean {
  return isMotionReduced();
}

export default function FriendDiagnosisPage({
  params,
  locale = "ja",
  welcomeGroup = "show",
  afterSlidesGroup = "classic",
}: {
  params: Promise<{ inviteCode: string }>;
  locale?: AppResultLocale;
  // 「ようこそ」画面を出すかの出し分け (日本語版のみ。lib/friend-welcome-test.ts)。
  welcomeGroup?: FriendWelcomeGroup;
  // 答え終えたあとの待ち画面を出すかの出し分け (日本語版のみ。lib/friend-after-slides-test.ts)。
  afterSlidesGroup?: FriendAfterSlidesGroup;
}) {
  const { inviteCode } = use(params);
  const copy = FRIEND_COPY[locale];
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#E4E0F5] flex flex-col flex-1 items-center justify-center">
          <p className="text-sm font-bold text-[#2E2E5C]/70">{copy.loading}</p>
        </div>
      }
    >
      <FriendContent
        inviteCode={inviteCode}
        locale={locale}
        welcomeGroup={welcomeGroup}
        afterSlidesGroup={afterSlidesGroup}
      />
    </Suspense>
  );
}

/** ローカル専用ルートから、本番DB・計測を使わず同じ招待ページを表示する。 */
export function FriendDiagnosisPreview({
  locale = "ja",
  welcomeGroup = "show",
  afterSlidesGroup = "classic",
}: {
  locale?: AppResultLocale;
  welcomeGroup?: FriendWelcomeGroup;
  afterSlidesGroup?: FriendAfterSlidesGroup;
}) {
  return (
    <FriendContent
      inviteCode="DEVPREVIEW"
      locale={locale}
      welcomeGroup={welcomeGroup}
      afterSlidesGroup={afterSlidesGroup}
      previewMode
      previewOwner={PREVIEW_OWNER_INFO[locale]}
    />
  );
}

function FriendContent({
  inviteCode,
  locale,
  welcomeGroup,
  afterSlidesGroup,
  previewMode = false,
  previewOwner,
}: {
  inviteCode: string;
  locale: AppResultLocale;
  welcomeGroup: FriendWelcomeGroup;
  afterSlidesGroup: FriendAfterSlidesGroup;
  previewMode?: boolean;
  previewOwner?: OwnerInfo;
}) {
  const router = useRouter();
  const copy = FRIEND_COPY[locale];
  const [owner, setOwner] = useState<OwnerInfo>(
    () => previewOwner ?? EMPTY_OWNER_INFO,
  );
  // 導線改善: intro (owner トリセツ全文) を廃止し、踏んだ瞬間から質問 (scale) 直行。
  // owner のトリセツ相当は送信完了後の /evaluate/sent で「ご褒美」+自己診断CTAとして表示。
  // 日本語版だけ、質問の前に「ようこそ」画面 (数秒で自動的に質問へ進む) をはさむ。
  // 2026-12-02 に招待コードごとの出し分けを終え、本番は全員ようこそ画面なし (lib/friend-welcome-test.ts)。
  //   ようこそ画面は確認用の表示 (welcomeGroup="show") でだけ出る。
  const hasWelcome = locale === "ja" && welcomeGroup === "show";
  const [phase, setPhase] = useState<Phase>(hasWelcome ? "welcome" : "scale");
  // friend-info の応答が返ったか (成功・失敗どちらでも true)。「ようこそ」画面で、
  // 名前を含む文を出してよいかの判断に使う。
  const [ownerReady, setOwnerReady] = useState(previewMode);
  const introVersion = hasWelcome ? FRIEND_INTRO_VERSION : "none";
  // 出し分けの群を計測の metadata に載せていた (2026-12-02 の出し分けの間だけ)。終了後は何も載せない。
  //   出し分けを再開するときに呼び出し側を変えずに済むよう、形は残す。
  const welcomeTestMeta = useMemo((): Record<string, string> => ({}), []);
  // 答え終えたあとの待ち画面を出すか (日本語版の slides の群だけ)。
  const hasAfterSlides = locale === "ja" && afterSlidesGroup === "slides";
  // 待ち画面の「理解度の結果を見る」で移る先 (答え終えた画面)。保存が終わったときに決まる。
  const [afterSlidesPath, setAfterSlidesPath] = useState<string | null>(null);
  // 待ち画面の「自分も診断する」の行き先。答え終えた画面のボタンと同じく、招待コードを
  // ?source= に載せて、招待の連なり (source_user_id) をつなぐ。
  const afterSlidesDiagnoseHref = `/diagnosis?source=${encodeURIComponent(inviteCode)}`;
  const finishAfterSlides = useCallback(() => {
    // 3枚を見終えてボタンが出た (待ち画面で帰った人と分けるため)。件数が少ないので /api/event 経由。
    if (!previewMode) {
      trackViaApi("friend_after_slides_finished", {
        after_test: FRIEND_AFTER_SLIDES_TEST_VERSION,
        after_group: "slides",
      });
    }
  }, [previewMode]);
  const seeResultAfterSlides = useCallback(() => {
    if (afterSlidesPath) router.push(afterSlidesPath);
  }, [afterSlidesPath, router]);
  // 「ようこそ」画面が消えていく途中か。消え終わるまでは質問画面の上に重ねたままにする。
  const [welcomeLeaving, setWelcomeLeaving] = useState(false);
  const finishWelcome = useCallback(() => {
    setWelcomeLeaving(true);
    setPhase("scale");
    setTimeout(() => setWelcomeLeaving(false), WELCOME_LEAVE_MS);
    // ようこそ画面を最後まで見た (途中で閉じた人と分けるため)。件数が少ないので /api/event 経由。
    if (!previewMode) {
      trackViaApi("friend_welcome_finished", {
        welcome_test: FRIEND_WELCOME_TEST_VERSION,
        welcome_group: "show",
      });
    }
  }, [previewMode]);
  const [pageIdx, setPageIdx] = useState<number>(0);
  const [scaleAnswers, setScaleAnswers] = useState<Record<number, AnswerValue>>(
    {},
  );
  const [perceiverName, setPerceiverName] = useState<string>(copy.friend);
  // ③ 本人へのメッセージ (任意・最大200字)
  const [message, setMessage] = useState<string>("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  // 送信中フラグ (待機ページの代わり: メッセージ画面のボタンをローディング表示にする)。
  const [isSubmitting, setIsSubmitting] = useState(false);
  // 招待コードが実在しない (friend-info が 404)。30問答えた後の送信で初めて失敗
  // させないため、判明した時点で回答フェーズに入れず無効リンク画面を出す。
  const [inviteInvalid, setInviteInvalid] = useState(false);
  const trackedLanding = useRef(false);
  const inviteValidated = useRef(false);
  const firstAnswerQuestionId = useRef<number | null>(null);
  const trackedAnswerStart = useRef(false);

  // ===== 初期化: invite_code から owner 情報取得 =====
  useEffect(() => {
    if (previewMode) {
      inviteValidated.current = true;
      return;
    }

    fetch(`/api/friend-info?code=${encodeURIComponent(inviteCode)}`)
      .then((res) => {
        if (res.status === 404) {
          setInviteInvalid(true);
          return null;
        }
        // 404 以外の失敗 (一時的なネットワーク/サーバエラー) は従来どおり寛容に進める
        // (owner 名が「友達」表示になるだけで回答は可能)。
        return res.ok ? res.json() : null;
      })
      .then((data) => {
        if (!data) return;
        inviteValidated.current = true;
        if (!trackedLanding.current) {
          trackedLanding.current = true;
          track("friend_landing_viewed", {
            inviteCode,
            metadata: { intro: introVersion, ...welcomeTestMeta },
          });
        }
        // API確認より先に最初の回答が行われた場合も、検証完了後に開始イベントを補完する。
        if (
          firstAnswerQuestionId.current !== null &&
          !trackedAnswerStart.current
        ) {
          trackedAnswerStart.current = true;
          track("friend_answer_started", {
            inviteCode,
            metadata: {
              questionId: firstAnswerQuestionId.current,
              ...welcomeTestMeta,
            },
          });
        }
        setOwner({
          displayName: data.displayName ?? null,
          typeName: data.typeName ?? null,
          typeSubtitle: data.typeSubtitle ?? null,
          fullCode: data.fullCode ?? null,
          modifierLabel: data.modifierLabel ?? null,
          sixteenTypeId: (data.sixteenTypeId as SixteenTypeId | null) ?? null,
          thirtyTwoTypeId:
            (data.thirtyTwoTypeId as ThirtyTwoTypeId | null) ?? null,
        });
      })
      .catch(() => {})
      .finally(() => setOwnerReady(true));
  }, [inviteCode, previewMode, introVersion, welcomeTestMeta]);

  // 「次へ」等でステップ (ページ / フェーズ) が変わったら、必ず最上部へ。
  //   setState と同フレームで window.scrollTo すると、まだ差し替わっていない旧ページ上で
  //   スクロールが始まり、直後の DOM 差し替え (特にモバイル + スクロール連動ヘッダー) で
  //   アニメーションが中断され、中途半端な位置に残ることがある。新画面の描画後 (rAF) に
  //   実行することで、確実に上まで戻す。
  useEffect(() => {
    const behavior: ScrollBehavior = prefersReducedMotion() ? "auto" : "smooth";
    const id = requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior });
    });
    return () => cancelAnimationFrame(id);
  }, [phase, pageIdx]);

  const subjectLabel = owner.displayName?.trim() || copy.friend;

  // ===== ハンドラ =====
  const handleScaleAnswer = (questionId: number, value: AnswerValue) => {
    if (firstAnswerQuestionId.current === null) {
      firstAnswerQuestionId.current = questionId;
    }
    if (
      !previewMode &&
      inviteValidated.current &&
      !trackedAnswerStart.current
    ) {
      trackedAnswerStart.current = true;
      track("friend_answer_started", {
        inviteCode,
        metadata: { questionId, ...welcomeTestMeta },
      });
    }
    setScaleAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const currentScalePage = SCALE_PAGES[pageIdx];
  const isCurrentScalePageComplete = currentScalePage.every(
    (q) => scaleAnswers[q.id] !== undefined,
  );

  // 最上部スクロールはステップ変化を監視する useEffect に集約 (旧ページ上での
  // 早すぎる scrollTo を避けるため、ここでは状態更新のみ)。
  const handleScaleNext = () => {
    if (!isCurrentScalePageComplete) return;
    if (pageIdx < SCALE_PAGES.length - 1) {
      setPageIdx((p) => p + 1);
    } else {
      // おまけ choice 3 問は 2026-07-20 に廃止。30問完了後はメッセージ入力へ直行。
      setPhase("message");
    }
  };

  const handleScalePrev = () => {
    if (pageIdx > 0) {
      setPageIdx((p) => p - 1);
    }
  };


  const submit = async () => {
    if (isSubmitting) return; // 二重送信ガード
    setIsSubmitting(true);
    setSubmitError(null);

    // ローカルUI確認では回答を保存せず、既存の完了結果プレビューへ接続する。
    if (previewMode) {
      const previewPath = `/dev/evaluate-sent-preview${locale === "ja" ? "" : `?locale=${locale}`}`;
      if (hasAfterSlides) {
        setAfterSlidesPath(previewPath);
        setPhase("after");
        return;
      }
      router.push(previewPath);
      return;
    }

    try {
      const res = await fetch("/api/friend-answer/v2", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inviteCode,
          scaleAnswers,
          perceiverName,
          message,
          locale,
          // consent 画面を廃止したため、常に false (有料レポートへの名前付き掲載はしない)。
          pdfConsent: false,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok || !data?.friendPerceptionId) {
        setSubmitError(
          locale === "ko"
            ? copy.submitErrorBody
            : (data?.error ?? `HTTP ${res.status}`),
        );
        setIsSubmitting(false);
        setPhase("error");
        return;
      }
      // friend-info が一時エラーでも回答保存に成功した場合は、有効な招待だったことが
      // 確定する。この時点で不足している到達・初回回答イベントを順序どおり補完する。
      if (!trackedLanding.current) {
        trackedLanding.current = true;
        track("friend_landing_viewed", {
          inviteCode,
          metadata: { intro: introVersion, ...welcomeTestMeta },
        });
      }
      if (!trackedAnswerStart.current) {
        trackedAnswerStart.current = true;
        track("friend_answer_started", {
          inviteCode,
          metadata: {
            questionId: firstAnswerQuestionId.current,
            ...welcomeTestMeta,
          },
        });
      }
      track("friend_answer_completed", {
        inviteCode,
        metadata: {
          perceivedTypeId: data.perception?.typeId,
          perceivedFullCode: data.perception?.fullCode,
          confidence: data.perception?.confidence,
          ...welcomeTestMeta,
          ...(locale === "ja"
            ? {
                after_test: FRIEND_AFTER_SLIDES_TEST_VERSION,
                after_group: afterSlidesGroup,
              }
            : {}),
        },
      });
      // Day 12-Polish-F: 送信完了後は獲得エンジン (理解度 + あなたの目に映る owner
      // + 自己診断 CTA) を返す遷移ページへ。詳細ギャップ/課金は owner 限定の
      // /evaluate/result 側に集約し、友達にはここでは出さない。
      // 送信中表示のまま結果ページへ直接遷移する
      // (遷移するので isSubmitting は false に戻さない = 二重送信も防ぐ)。
      const sentPath = `${locale === "ja" ? "" : `/${locale}`}/evaluate/sent/${data.friendPerceptionId}`;
      if (hasAfterSlides) {
        // slides の群: 回答は保存済み。待ち画面を出してから移る (先に読み込んでおく)。
        router.prefetch(sentPath);
        setAfterSlidesPath(sentPath);
        setPhase("after");
        return;
      }
      router.push(sentPath);
    } catch (err) {
      setSubmitError(
        locale === "ko"
          ? copy.submitErrorBody
          : err instanceof Error
            ? err.message
            : copy.unknownError,
      );
      setIsSubmitting(false);
      setPhase("error");
    }
  };

  // ===== 画面分岐 (intro 廃止: 初期 phase="scale" で質問直行) =====
  // 無効な招待リンクは回答フェーズより優先して表示 (どのフェーズでも上書き)。
  if (inviteInvalid) {
    return <InvalidInviteScreen locale={locale} />;
  }

  if (phase === "welcome" || phase === "scale") {
    // 「ようこそ」画面は、質問画面の上に重ねて出す。質問画面は裏で先に用意しておき
    // (絵の読み込みも済ませる)、終わったら「ようこそ」画面だけをふわっと消して、
    // 画面を作り直さずにそのまま質問へつなぐ。重ねている間、裏の質問画面は操作できない。
    return (
      <>
        <div className="contents" inert={phase === "welcome"}>
          <ScaleScreen
            page={pageIdx}
            locale={locale}
            totalPages={SCALE_PAGES.length}
            questions={currentScalePage}
            subjectLabel={subjectLabel}
            scaleAnswers={scaleAnswers}
            perceiverName={perceiverName}
            onPerceiverNameChange={setPerceiverName}
            onAnswer={handleScaleAnswer}
            onNext={handleScaleNext}
            onPrev={handleScalePrev}
            isPageComplete={isCurrentScalePageComplete}
          />
        </div>
        {phase === "welcome" || welcomeLeaving ? (
          <div
            className={`fixed inset-0 z-[60] flex flex-col overflow-y-auto overscroll-contain bg-[#FCFCFC] ${
              welcomeLeaving ? "friend-welcome-leave pointer-events-none" : ""
            }`}
          >
            <FriendWelcomeLoader
              ownerName={owner.displayName?.trim() || null}
              ownerReady={ownerReady}
              onDone={finishWelcome}
            />
          </div>
        ) : null}
      </>
    );
  }


  if (phase === "after") {
    // 答え終えたあとの待ち画面 (slides の群だけ)。回答は保存済み。最後に
    // 「自分も診断する」「理解度の結果を見る」のボタンを出して、選んでもらう。
    return (
      <div className="flex min-h-screen flex-col bg-[#FCFCFC]">
        <FriendAfterAnswerLoader
          ownerName={owner.displayName?.trim() || null}
          diagnoseHref={afterSlidesDiagnoseHref}
          inviteCode={inviteCode}
          trackSource={previewMode ? undefined : "after_slides"}
          onFinished={finishAfterSlides}
          onSeeResult={seeResultAfterSlides}
        />
      </div>
    );
  }

  if (phase === "message") {
    // 名前は先頭で取得済み。ここは質問の最後の自由記入 (任意メッセージ) + 送信。
    return (
      <MessageScreen
        message={message}
        onMessageChange={setMessage}
        onSubmit={submit}
        submitting={isSubmitting}
        locale={locale}
      />
    );
  }

  // phase === "error"
  return (
    <ErrorScreen
      message={submitError ?? copy.submitErrorTitle}
      onRetry={submit}
      locale={locale}
    />
  );
}


// =========================================================================
// Scale 画面 (Day 9 /diagnosis と統一: lavender + sunYellow + 立体 CTA)
// =========================================================================
function ScaleScreen({
  page,
  locale,
  totalPages,
  questions,
  subjectLabel,
  scaleAnswers,
  perceiverName,
  onPerceiverNameChange,
  onAnswer,
  onNext,
  onPrev,
  isPageComplete,
}: {
  page: number;
  locale: AppResultLocale;
  totalPages: number;
  questions: FriendQuestionV2[];
  subjectLabel: string;
  scaleAnswers: Record<number, AnswerValue>;
  perceiverName: string;
  onPerceiverNameChange: (v: string) => void;
  onAnswer: (qId: number, v: AnswerValue) => void;
  onNext: () => void;
  onPrev: () => void;
  isPageComplete: boolean;
}) {
  const copy = FRIEND_COPY[locale];
  const isLastPage = page === totalPages - 1;
  const inviteeName = subjectLabel;
  // 名前は自己診断のニックネームと同様、最初のページ先頭で必須入力。
  // 初期値 "友達" (state 初期値) は未入力と同等扱い。
  const nameTrimmed = perceiverName.trim();
  const isPlaceholderName = nameTrimmed === "" || nameTrimmed === copy.friend;
  const hasName = !isPlaceholderName;

  // 自己診断 (diagnosis/page.tsx 244-274) と同じオートスクロール:
  //   回答すると同ページ内の「次の未回答質問」へスクロール + フォーカス。
  //   次が回答済み (答え直し等) / ページ最後の質問 は自動送りしない。
  const questionRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const answerAndAdvance = (questionId: number, value: AnswerValue) => {
    onAnswer(questionId, value);
    const idx = questions.findIndex((q) => q.id === questionId);
    if (idx === -1) return;
    const next = questions[idx + 1];
    if (!next) return; // ページ最後 → 「次へ」ボタンに委譲
    if (scaleAnswers[next.id] !== undefined) return; // 次が回答済み → 留まる
    const el = questionRefs.current[next.id];
    if (!el) return;
    const behavior: ScrollBehavior = prefersReducedMotion() ? "auto" : "smooth";
    // クリックの再レンダー後に実行 (1 フレーム遅延)。
    requestAnimationFrame(() => {
      el.scrollIntoView({ behavior, block: "center" });
      // a11y: フォーカスも次の質問へ (スクロール済みなので preventScroll)。
      el.focus({ preventScroll: true });
    });
  };

  return (
    // 自己診断ページ (diagnosis) と同じ構成: 共通ヘッダー + 白背景 + 区切り線質問 +
    // 質問下インライン CTA + 共通フッター。
    <>
      {/* サイト共通ヘッダー (16P 風スクロール連動) */}
      <ScrollHideHeader>
        <TopHeader locale={locale} />
      </ScrollHideHeader>
      <div className="flex flex-col flex-1 min-h-screen pb-12 bg-white">
        {/* 自己診断の page 0 と同様、最上部にヒーロー (見出しは友達診断向けに差し替え)。
            単一ページのため進捗バーは出さない (diagnosis の page 0 と同じ)。 */}
        <DiagnosisHero
          title={copy.testTitle}
          subtitle={copy.heroSubtitle}
          imageSrc="/mascot/friend-hero.png"
          imageAlt={copy.heroAlt}
          // 日本語の1ページ目だけ、絵の代わりに「3つの手順」を出す（2026-12-08、自己診断の1ページ目と同じ）。
          steps={locale === "ja" && page === 0 ? friendHeroStepsJa(subjectLabel) : undefined}
        />

        <main className={`flex flex-col flex-1 w-full pb-4 ${locale === "ja" && page === 0 ? "pt-0" : "pt-6"}`}>
          {/* 名前入力: 自己診断のニックネームと同様、最初のページ先頭に白カードで置く。 */}
          {page === 0 && (
            <div className="mb-8 mx-auto w-full max-w-[1080px] px-4 md:px-8">
              <div className="rounded-2xl border border-[#2E2E5C]/10 bg-white p-6 shadow-[0_2px_10px_rgba(42,58,92,0.08)]">
                <div className="mx-auto max-w-md">
                  <label
                    htmlFor="perceiver-name"
                    className="mb-4 block text-center font-bold leading-relaxed text-[#2E2E5C]"
                    style={{ fontSize: "clamp(20px, 2.4vw, 26px)" }}
                  >
                    {copy.nicknamePrompt}
                  </label>
                  <input
                    id="perceiver-name"
                    type="text"
                    value={isPlaceholderName ? "" : perceiverName}
                    onChange={(e) => onPerceiverNameChange(e.target.value)}
                    maxLength={20}
                    placeholder=""
                    autoComplete="off"
                    className="w-full rounded-xl border border-[#2E2E5C]/25 bg-white px-4 py-3.5 text-center text-lg font-bold text-[#2E2E5C] transition-colors focus:border-[#5B5BEF] focus:outline-none focus:ring-2 focus:ring-[#5B5BEF]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 質問: 自己診断の QuestionCard と同じ「区切り線 + 中央見出し + 大きめ○」。
              friend は質問文が動的 (renderQuestionText) のため同デザインをインライン展開。 */}
          {questions.map((q) => {
            const answered = scaleAnswers[q.id] !== undefined;
            return (
              <div
                key={q.id}
                ref={(el) => {
                  questionRefs.current[q.id] = el;
                }}
                tabIndex={-1}
                aria-label={copy.questionAria(q.id)}
                className={`mx-auto w-full max-w-[1080px] border-b border-[#2E2E5C]/10 px-4 py-8 outline-none transition-opacity duration-300 sm:py-10 md:px-8 ${
                  answered ? "opacity-50 hover:opacity-100 focus-within:opacity-100" : ""
                }`}
              >
                {/* phrase-jp + phraseWrapJa: 自己診断の QuestionCard と同じく文節で折り返す */}
                <p className="phrase-jp mx-auto mb-7 max-w-3xl text-center text-[17px] font-bold leading-relaxed text-[#2E2E5C] sm:text-[20px]">
                  {phraseWrapJa(friendQuestionText(locale, q, inviteeName))}
                </p>
                <LikertScale
                  value={scaleAnswers[q.id]}
                  onChange={(v) => answerAndAdvance(q.id, v)}
                  leftLabel={copy.scaleLeft}
                  rightLabel={copy.scaleRight}
                  optionLabels={copy.scaleOptions}
                  size="lg"
                />
              </div>
            );
          })}

          {/* 質問の下の CTA (自己診断と同じインライン配置)。全問回答 + (page 0 は
              お名前入力) で活性化。 */}
          <div className="mx-auto mt-10 flex w-full max-w-[1080px] flex-col items-center gap-3 px-4 md:px-8">
            <button
              type="button"
              onClick={onNext}
              disabled={!isPageComplete || (page === 0 && !hasName)}
              className={soraPrimary}
            >
              {isLastPage ? copy.finishQuestions : copy.next}
            </button>
            {page > 0 && (
              <button type="button" onClick={onPrev} className={ctaSecondary}>
                {copy.back}
              </button>
            )}
            {page === 0 && isPageComplete && !hasName && (
              <p className="text-center text-xs font-bold text-[#E86AA6]">
                {copy.nicknameRequired}
              </p>
            )}
          </div>
        </main>
      </div>
      {/* サイト共通フッター */}
      <TopFooter locale={locale} />
    </>
  );
}

// =========================================================================
// 無効な招待リンク画面 (friend-info が 404 のとき)
// 回答させてから失敗させない。再試行しても解消しないため、リトライは出さず
// 自己診断への導線だけ置く。
// =========================================================================
function InvalidInviteScreen({ locale }: { locale: AppResultLocale }) {
  const copy = FRIEND_COPY[locale];
  return (
    <>
      <ScrollHideHeader>
        <TopHeader locale={locale} />
      </ScrollHideHeader>
      <div className="flex min-h-screen flex-col items-center justify-center bg-white px-5 py-10 pb-32">
        <p className="mb-4 text-base font-black text-[#2E2E5C]">
          {copy.invalidTitle}
        </p>
        <p className="mb-6 max-w-sm text-center text-xs font-bold leading-relaxed text-[#2E2E5C]/70">
          {copy.invalidDescription}
        </p>
        <StickyCtaFooter>
          <a
            href={`${locale === "ja" ? "" : `/${locale}`}/diagnosis`}
            className={ctaPrimary}
          >
            {copy.invalidCta}
          </a>
        </StickyCtaFooter>
      </div>
      <TopFooter locale={locale} />
    </>
  );
}

// =========================================================================
// Error 画面
// =========================================================================
function ErrorScreen({
  message,
  onRetry,
  locale,
}: {
  message: string;
  onRetry: () => void;
  locale: AppResultLocale;
}) {
  const copy = FRIEND_COPY[locale];
  return (
    <div className="min-h-screen bg-[#E4E0F5] flex flex-col flex-1 items-center justify-center px-5 py-10 pb-32">
      <p className="text-base font-black text-[#2E2E5C] mb-4">
        {copy.submitErrorTitle}
      </p>
      <p className="text-xs text-[#2E2E5C]/70 font-bold mb-6 text-center">
        {message}
      </p>
      {/* Polish-D-A FINAL: 再試行ボタンを StickyCtaFooter に移動 */}
      <StickyCtaFooter>
        <button type="button" onClick={onRetry} className={ctaPrimary}>
          {copy.retry}
        </button>
      </StickyCtaFooter>
    </div>
  );
}

// =========================================================================
// 質問の最後の自由記入 (任意メッセージ) + 送信。名前は先頭で取得済み。
// 他画面と同じ共通ヘッダー / 白背景 / 共通フッターに揃える。
// =========================================================================
const MESSAGE_MAX = 200;

function MessageScreen({
  message,
  onMessageChange,
  onSubmit,
  submitting,
  locale,
}: {
  message: string;
  onMessageChange: (v: string) => void;
  onSubmit: () => void;
  submitting: boolean;
  locale: AppResultLocale;
}) {
  const copy = FRIEND_COPY[locale];
  return (
    <>
      <ScrollHideHeader>
        <TopHeader locale={locale} />
      </ScrollHideHeader>
      {/* min-h-screen / flex-1 を外し、内容の高さに合わせてフッターを近づける
          (CTA とフッターの間の余白を詰める)。 */}
      <div className="flex flex-col bg-white pb-8">
        <DiagnosisHero
          title={copy.testTitle}
          subtitle={copy.heroSubtitle}
          imageSrc="/mascot/friend-hero.png"
          imageAlt={copy.heroAlt}
        />
        <main className="flex w-full flex-col items-center px-4 pt-6 pb-4 md:px-8">
          <div className="mx-auto w-full max-w-xl">
            {/* 見出し・ラベル・プレースホルダの重複を解消: 見出しに「本人へひとこと(任意)」を
                集約し、ラベルと文字数カウンタは廃止。プレースホルダは補足のみ。 */}
            <h2 className="mb-6 text-center text-[22px] font-black leading-relaxed text-[#2E2E5C] sm:text-[24px]">
              {copy.messageTitle}
            </h2>

            <div className="rounded-2xl border border-[#2E2E5C]/10 bg-white p-6 shadow-[0_2px_10px_rgba(42,58,92,0.08)]">
              <textarea
                id="perceiver-message"
                aria-label={copy.messageAria}
                value={message}
                onChange={(e) =>
                  onMessageChange(e.target.value.slice(0, MESSAGE_MAX))
                }
                maxLength={MESSAGE_MAX}
                rows={4}
                placeholder={copy.messagePlaceholder}
                className="w-full resize-none rounded-xl border border-[#2E2E5C]/25 bg-white px-4 py-3 text-[15px] font-bold text-[#2E2E5C] transition-colors focus:border-[#5B5BEF] focus:outline-none focus:ring-2 focus:ring-[#5B5BEF]"
              />
            </div>

            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={onSubmit}
                disabled={submitting}
                aria-busy={submitting}
                className={soraPrimary}
              >
                {submitting ? copy.submitting : copy.seeResult}
              </button>
            </div>
            {locale === "ko" ? (
              <p className="mx-auto mt-3 max-w-lg text-center text-[11px] leading-[1.7] text-[#2E2E5C]/55">
                결과 보기를 누르면 답변, 이름과 선택적으로 입력한 메시지가 친구 결과 생성·저장에 사용됩니다. 자세한 내용은{" "}
                <Link href="/ko/privacy" className="font-bold underline underline-offset-2">
                  개인정보처리방침
                </Link>
                에서 확인할 수 있습니다.
              </p>
            ) : null}
          </div>
        </main>
      </div>
      <TopFooter locale={locale} />
    </>
  );
}
