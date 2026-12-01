// ③「あなたの注意点」直下の「シーン別の注意点」(2026-07-14 指示 / 2026-07-15 本文投入)。
//
// - 未解放: SceneCautionTeaser ... 深掘りロック (DeepDiveSections) と同じ体裁
//   (色付きの鍵円を横並び + 中央に解除カード)。
// - 解放済み: SceneCautionList ... 本文 (part-two-resolve の buildSceneCautions)。
//   組版は武器/関係別と同じチェックリスト風で、アイコンはシーン色の注意マーク。
//
// サーバコンポーネント (状態なし)。CTA は PaywallScrollButton (client) に委譲。

import { PaywallScrollButton } from "@/components/result/PaywallScrollButton";
import { LOCK_GIFT_CTA, UNLOCK_GIFT_CTA, type LockCtaStyle } from "@/lib/lock-cta-style";
import { LockGiftBody, LockGiftTitle, LockUnlockTitle } from "@/components/result/LockGiftText";
import { LockBadgeGlyph } from "@/components/result/LockBadgeGlyph";
import { RelationLockGrid } from "@/components/result/RelationLockGrid";
import { SCENE_CAUTION_ID } from "@/lib/scroll-to-paywall";
import type { SceneCaution } from "@/lib/part-two-resolve";
import type { AppResultLocale } from "@/i18n/result";

// 鍵アイコン (RelationsLocked / DeepDiveSections と同一形状)。

// シーン。色は関係別の見られ方と同系統のパレット。
const SCENE_ITEMS: { label: string; color: string }[] = [
  { label: "友達といる時", color: "#56BFE8" },
  { label: "恋人といる時", color: "#F48BAE" },
  { label: "キャリアにおいて", color: "#4CAF7D" },
  { label: "家族といる時", color: "#F2C14E" },
];

const KO_SCENE_ITEMS: { label: string; color: string }[] = [
  { label: "친구와 있을 때", color: "#56BFE8" },
  { label: "연인과 있을 때", color: "#F48BAE" },
  { label: "커리어에서", color: "#4CAF7D" },
  { label: "가족과 있을 때", color: "#F2C14E" },
];

const EN_SCENE_ITEMS: { label: string; color: string }[] = [
  { label: "With friends", color: "#56BFE8" },
  { label: "With a partner", color: "#F48BAE" },
  { label: "In your career", color: "#4CAF7D" },
  { label: "With family", color: "#F2C14E" },
];

const ID_SCENE_ITEMS: { label: string; color: string }[] = [
  { label: "Bersama teman", color: "#56BFE8" },
  { label: "Bersama pasangan", color: "#F48BAE" },
  { label: "Dalam karier", color: "#4CAF7D" },
  { label: "Bersama keluarga", color: "#F2C14E" },
];

// 解放済みの実表示。武器/関係別と同じ組版 (枠なし2カラム・太字タイトル + 字下げ本文)。
// アイコンは「注意点」なので警告三角。色はティザーの鍵円と同じシーン別カラー。
export function SceneCautionList({
  items,
  locale = "ja",
}: {
  items: SceneCaution[];
  locale?: AppResultLocale;
}) {
  const sceneItems = locale === "en" ? EN_SCENE_ITEMS : locale === "id" ? ID_SCENE_ITEMS : locale === "ko" ? KO_SCENE_ITEMS : SCENE_ITEMS;
  const colorOf = (scene: string) =>
    sceneItems.find((it) => it.label === scene)?.color ?? "#2E2E5C";
  return (
    <div className="mt-6">
      <h3 className="mb-3 text-[20px] font-black text-[#2E2E5C]">
        {locale === "en" ? "Handle with care in different situations" : locale === "id" ? "Hal yang perlu diperhatikan dalam berbagai situasi" : locale === "ko" ? "상황별 주의점" : "シーン別の注意点"}
      </h3>
      <div className="grid grid-cols-1 gap-x-8 gap-y-5 md:grid-cols-2">
        {items.map((it) => (
          <div key={it.scene}>
            <p className="mb-1 flex items-center gap-2 text-[15px] font-black text-[#2E2E5C]">
              <span
                aria-hidden="true"
                className="flex h-5 w-5 flex-shrink-0 items-center justify-center"
                style={{ color: colorOf(it.scene) }}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              </span>
              {it.scene}
            </p>
            <p className="body-gothic pl-7 text-[14px] leading-[1.6] text-[#1A1A1A]">
              {it.body}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SceneCautionTeaser({
  locale = "ja",
  lockStyle = "lock",
}: {
  locale?: AppResultLocale;
  /** 鍵のカードの見せ方（lib/lock-cta-style.ts）。未指定は本番と同じ lock。 */
  lockStyle?: LockCtaStyle;
}) {
  const gift = lockStyle === "gift" && locale === "ja";
  const hybrid = lockStyle === "unlock" && locale === "ja";
  const sceneItems = locale === "en" ? EN_SCENE_ITEMS : locale === "id" ? ID_SCENE_ITEMS : locale === "ko" ? KO_SCENE_ITEMS : SCENE_ITEMS;
  return (
    <div className="mt-6">
      <h3 className="mb-3 text-[20px] font-black text-[#2E2E5C]">
        {locale === "en" ? "Handle with care in different situations" : locale === "id" ? "Hal yang perlu diperhatikan dalam berbagai situasi" : locale === "ko" ? "상황별 주의점" : "シーン別の注意点"}
      </h3>
      <div
        id={SCENE_CAUTION_ID}
        className="rounded-2xl border border-[#ECEDF6] bg-white px-4 py-8 shadow-[0_6px_20px_rgba(46,46,92,0.09)] md:px-10 md:py-10"
      >
        {/* 鍵付きの円 (SP 2列 / md 4列)。画面内に入ると色線を一度だけ描く。 */}
        <RelationLockGrid items={sceneItems} desktopColumns={4} />

        {/* 解除カード (上辺アクセント線 + 鍵バッジ) */}
        <div className="result-themed-lock-card relative mx-auto max-w-[480px] rounded-xl border border-[#E3E6F5] border-t-[3px] border-t-[#5B5BEF] px-5 pb-6 pt-7 text-center md:max-w-[640px]">
          <span className="result-themed-lock-badge absolute -top-4 left-1/2 flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full bg-[#5B5BEF] text-white">
            <LockBadgeGlyph style={gift ? "gift" : "lock"} size={14} />
          </span>
          <p className="mb-1.5 text-[19px] font-black text-[#2E2E5C]">
            {locale === "en" ? "Unlock now" : locale === "id" ? "Buka sekarang" : locale === "ko" ? "지금 잠금 해제" : gift ? <LockGiftTitle /> : hybrid ? <LockUnlockTitle /> : "今すぐロックを解除"}
          </p>
          <p className="mb-4 text-[13px] font-bold leading-relaxed text-[#2E2E5C]/65">
            {locale === "en" ? (
              "Unlock the Complete Edition to see the situations where you may need extra care."
            ) : locale === "id" ? (
              "Buka Edisi Lengkap untuk melihat situasi yang mungkin membutuhkan perhatian ekstra."
            ) : locale === "ko" ? (
              "여기서부터는 상황별로 걸려 넘어지기 쉬운 지점이 담겨 있어요."
            ) : gift ? (
              <LockGiftBody source={"scene_caution_card"} />
            ) : (
              <>
                ここから先には、<span className="inline-block">シーン別のつまずきポイントが書かれています。</span>
              </>
            )}
          </p>
          <PaywallScrollButton
            source="scene_caution_card"
            className="result-themed-cta flex w-full items-center justify-center rounded-full bg-[#5B5BEF] px-6 py-3 text-[13px] font-black text-white shadow-[0_4px_0_#3d3dc4] transition-all hover:translate-y-0.5 hover:shadow-[0_2px_0_#3d3dc4]"
          >
            {locale === "en" ? "See the complete result" : locale === "id" ? "Lihat hasil lengkap" : locale === "ko" ? "지금 확인하기" : gift ? LOCK_GIFT_CTA : hybrid ? UNLOCK_GIFT_CTA : "今すぐアクセス"}
          </PaywallScrollButton>
        </div>
      </div>
    </div>
  );
}
