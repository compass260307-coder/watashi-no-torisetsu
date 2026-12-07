"use client";

// 相性診断ページ /aisho・/ko/aisho
//
// 32タイプから2つ選んで相性を見る、診断不要の回遊コンテンツ。
// 完全静的 (Supabase/セッション/owner_token 不要)。?a=&b= のクエリ駆動でシェア可。
// ロジックは lib/aisho-compat.ts (テーブル直引き・数値化なし)。
// 配色はネイビー #2A3A5C 直書き・非アクティブ #9BA3B4・グループ色は THIRTY_TWO_GROUP_COLOR。
// アイコンは依存ライブラリ不使用・インラインSVG (BottomNav.tsx 流儀)。

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { SmoothImage } from "@/components/ui/SmoothImage";
import { AISHO_RANK_IMAGE_DIMENSIONS } from "@/lib/aisho-rank-image";
import { UNOPTIMIZED_IN_DEV } from "@/lib/image-delivery";
import { MetaPurchaseFromQuery } from "@/components/MetaPurchaseFromQuery";
import { useSearchParams } from "next/navigation";
import {
  allThirtyTwoTypeIds,
  thirtyTwoEssence,
  thirtyTwoImagePath,
  thirtyTwoGroup,
  type ThirtyTwoTypeId,
} from "@/lib/thirty-two-types";
import { type ThirtyTwoGroup } from "@/lib/thirty-two-content/character-32";
import { compat, type AxisKey, type CompatRank } from "@/lib/aisho-compat";
// ★PR4: ④シーン別の本文はサーバゲート (/api/aisho/scenes) 経由でのみ取得する。
//   sceneLines() をクライアント import すると④本文が全部バンドルに載り漏れるため、
//   value import は撤去し、型 (SceneKey) だけ type-only import する (バンドル無害)。
import type { SceneKey } from "@/lib/aisho-scene-copy";
import { scrollToPaywall } from "@/lib/scroll-to-paywall";
import { useAishoEntryAccess } from "@/lib/use-aisho-navigation-access";
import characterImages from "@/generated/character-images.json";
import { DiagnosisAnalyzingLoader } from "@/components/DiagnosisAnalyzingLoader";
import { AishoAnalyzingVisual } from "@/components/aisho/AishoAnalyzingVisual";
import analyzingStyles from "@/components/aisho/AishoAnalyzingVisual.module.css";
import EnSiteFooter from "@/components/en/EnSiteFooter";
import EnSiteHeader from "@/components/en/EnSiteHeader";
import TopHeader from "@/components/top/TopHeader";
import TopFooter from "@/components/top/TopFooter";
import KoTopHeader from "@/components/ko/top/KoTopHeader";
import KoTopFooter from "@/components/ko/top/KoTopFooter";
import { FullAccessPromoCard } from "@/components/result/FullAccessPromoCard";
import { PaywallModal } from "@/components/result/PaywallModal";
import { PaidUnlockWatcher } from "@/components/result/PaidUnlockWatcher";
import { KO_RESULT_TYPES } from "@/i18n/ko/result";
import { EN_RESULT_TYPES } from "@/i18n/en/result";
import { ID_RESULT_TYPES } from "@/i18n/id/result";
import type { AppResultLocale } from "@/i18n/result";
import { versionCharacterAssetPath } from "@/lib/character-image";

// 結果ページ (/me) と同じブランドネイビーに統一 (旧 #2A3A5C)。
const NAVY = "#2E2E5C";
const INACTIVE = "#9BA3B4";

// 結果ヒーロー帯はランクに関わらず単一のピンクで統一する。
// トーンは /types の性格タイプ背景と同じ淡いパステル (明度86%・彩度61%相当)。
// 淡いので文字は白ではなくネイビー (HERO_TEXT) を乗せる。奥行き用に近い2値グラデ。
const HERO_BAND: [string, string] = ["#FAD3E3", "#F8C9DC"];
const HERO_TEXT = NAVY;

// キャラ画像: /me と同じく背景除去済みの透過版 (characters/cut) を優先し、
// 無いタイプのみ v3 原画へフォールバック (ヒーロー帯に自然に乗せるため)。
function heroImagePath(id: ThirtyTwoTypeId): string {
  const v3 = thirtyTwoImagePath(id);
  const file = v3.split("/").pop() ?? "";
  return characterImages.cut.includes(file)
    ? versionCharacterAssetPath(`/characters/cut/${file}`)
    : v3;
}

// 相性ランク画像 (S/A/B/C)。public/aisho/ranks/<rank>.png があれば使い、
// 無ければ null (呼び出し側で文字バッジにフォールバック)。
const RANK_IMAGES = new Set(characterImages.ranks as string[]);
function rankImagePath(rank: CompatRank): string | null {
  return RANK_IMAGES.has(rank) ? `/aisho/ranks/${rank}.webp` : null;
}

// カードのサムネ: 顔ズーム版 (characters/face・16P の顔アバター風) があれば優先。
// 無いタイプは v3 原画のまま。face 版は丸抜き、v3 は角丸で表示する。
function faceImagePath(id: ThirtyTwoTypeId): { src: string; isFace: boolean } {
  const v3 = thirtyTwoImagePath(id);
  const file = v3.split("/").pop() ?? "";
  // 空配列だと JSON から never[] に推論されるため string[] に明示キャスト
  return (characterImages.face as string[]).includes(file)
    ? {
        src: versionCharacterAssetPath(`/characters/face/${file}`),
        isFace: true,
      }
    : { src: v3, isFace: false };
}

// グループ = base16 の E×O (実データ確認済み)。二軸ラベルは E(外向/内向)×O(感性/現実)。
//   空 E−O＋=内向×感性 / 陸 E＋O−=外向×現実 / 海 E＋O＋=外向×感性 / 未知 E−O−=内向×現実
// 表示順は /types の帯と同じ 海→陸→空→未知。
const GROUP_META: {
  key: ThirtyTwoGroup;
}[] = [
  { key: "sea" },
  { key: "land" },
  { key: "sky" },
  { key: "unknown" },
];

// /types の帯と同じペール色 (v3 キャラ画像の背景色そのもの) と濃色見出し・斜めカット。
const BAND_COLOR: Record<ThirtyTwoGroup, string> = {
  sky: "#FDEFB4",
  sea: "#BEF2F9",
  land: "#D8F2C0",
  unknown: "#E7DCFB",
};
// グループ名の文字色 = 各グループ色の濃いバージョン (/types の DARK_COLOR と同じ値。
// 白だとペール帯とのコントラストが足りず読みにくい)。
const DARK_COLOR: Record<ThirtyTwoGroup, string> = {
  sky: "#8F6B14",
  sea: "#1D6E86",
  land: "#3F7A2E",
  unknown: "#6C4EB8",
};


const ALL_IDS = allThirtyTwoTypeIds();
const VALID = new Set<string>(ALL_IDS);

function isValid(id: string | null): id is ThirtyTwoTypeId {
  return id !== null && VALID.has(id);
}

function sectionId(key: ThirtyTwoGroup): string {
  return `aisho-group-${key}`;
}

function typeEssence(id: ThirtyTwoTypeId, locale: AppResultLocale): string {
  return locale === "ko"
    ? KO_RESULT_TYPES[id].essence
    : locale === "en"
      ? EN_RESULT_TYPES[id].essence
      : locale === "id"
        ? ID_RESULT_TYPES[id].essence
    : thirtyTwoEssence(id);
}

function groupLabel(key: ThirtyTwoGroup, locale: AppResultLocale): string {
  const labels: Record<ThirtyTwoGroup, Record<AppResultLocale, string>> = {
    sea: { ja: "海", ko: "바다", en: "Sea", id: "Laut" },
    land: { ja: "陸", ko: "대지", en: "Land", id: "Darat" },
    sky: { ja: "空", ko: "하늘", en: "Sky", id: "Langit" },
    unknown: { ja: "未知", ko: "미지", en: "Beyond", id: "Misteri" },
  };
  return labels[key][locale];
}

function aishoText(locale: AppResultLocale, ja: string, ko: string, en: string, id = en): string {
  return locale === "ko" ? ko : locale === "en" ? en : locale === "id" ? id : ja;
}

// ---- インラインSVG (依存ライブラリ不使用) --------------------------------

function HeartIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width={20}
      height={20}
      fill="none"
      stroke={NAVY}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20.8 8.6c0 4.4-7.2 9.4-8.8 10.4-1.6-1-8.8-6-8.8-10.4a4.8 4.8 0 0 1 8.8-2.7 4.8 4.8 0 0 1 8.8 2.7z" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width={16}
      height={16}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

// ---- ヘッダーのヒーロー画像 (動画は使わない方針・2026-09-23) ----------------
// 旧ループ動画の先頭フレームを WebP 化した静止画を表示する。

function HeroStillImage() {
  return (
    <SmoothImage
      src="/aisho/hero-still.webp"
      alt=""
      width={1916}
      height={1080}
      sizes="(min-width: 1080px) 468px, (min-width: 768px) calc(46vw - 29.44px), calc(100vw - 32px)"
      className="w-full rounded-3xl object-cover"
    />
  );
}

// ---- スロット (上部の選択枠) ---------------------------------------------

function Slot({
  id,
  label,
  onClear,
  locale,
}: {
  id: ThirtyTwoTypeId | null;
  label: string;
  onClear: () => void;
  locale: AppResultLocale;
}) {
  // 空/選択済みで高さが変わると選択のたびにレイアウトが揺れるため、両状態とも固定高。
  // 一覧カードと同じ文法: 白カードの上端から顔ズーム版キャラの頭をはみ出させ、
  // 体の切れ目はカード下端に揃えて隠す。名前はカードの下に出す (SP の幅でも破綻しない)。
  const CARD_H = "h-[96px] md:h-[150px]";
  if (!id) {
    return (
      <div className="flex-1">
        <div
          className={`${CARD_H} rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-1 px-2 text-center`}
          style={{ borderColor: INACTIVE, color: INACTIVE }}
        >
          <span className="text-2xl md:text-3xl leading-none">＋</span>
          <span className="text-xs md:text-sm font-bold">
            {aishoText(locale, "タップで選ぶ", "눌러서 선택", "Tap to choose", "Ketuk untuk memilih")}
          </span>
        </div>
        <p
          className="mt-1.5 text-center text-[11px] md:text-xs font-bold"
          style={{ color: INACTIVE }}
        >
          {label}
        </p>
      </div>
    );
  }
  const thumb = faceImagePath(id);
  return (
    <div className="flex-1">
      <div
        className={`relative ${CARD_H} rounded-2xl border-2 bg-white`}
        style={{ borderColor: NAVY }}
      >
        <button
          type="button"
          onClick={onClear}
          aria-label={
            locale === "ko"
              ? `${typeEssence(id, locale)} 선택 해제`
              : locale === "en"
                ? `Remove ${typeEssence(id, locale)}`
                : `${typeEssence(id, locale)}を外す`
          }
          className="absolute top-1.5 right-1.5 z-10 rounded-full p-1 text-white"
          style={{ background: NAVY }}
        >
          <CloseIcon />
        </button>
        {thumb.isFace ? (
          <SmoothImage
            src={thumb.src}
            alt={typeEssence(id, locale)}
            width={300}
            height={300}
            sizes="(min-width: 768px) 190px, 120px"
            className="absolute bottom-0 left-1/2 w-[120px] md:w-[190px] max-w-none -translate-x-1/2"
          />
        ) : (
          <SmoothImage
            src={thumb.src}
            alt={typeEssence(id, locale)}
            width={240}
            height={240}
            sizes="(min-width: 924px) 384px, (min-width: 768px) calc(50vw - 78px), (min-width: 592px) 254px, calc(50vw - 42px)"
            className="h-full w-full rounded-[14px] object-cover"
          />
        )}
      </div>
      <p
        className="mt-1.5 md:mt-2.5 text-center font-black text-sm md:text-lg leading-tight"
        style={{ color: NAVY }}
      >
        {typeEssence(id, locale)}
      </p>
    </div>
  );
}

// ---- シーンアイコン (インラインSVG・currentColor) -------------------------

function SceneIcon({ scene }: { scene: SceneKey }) {
  const common = {
    viewBox: "0 0 24 24",
    width: 18,
    height: 18,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (scene) {
    case "love": // heart
      return (
        <svg {...common}>
          <path d="M20.8 8.6c0 4.4-7.2 9.4-8.8 10.4-1.6-1-8.8-6-8.8-10.4a4.8 4.8 0 0 1 8.8-2.7 4.8 4.8 0 0 1 8.8 2.7z" />
        </svg>
      );
    case "friend": // users
      return (
        <svg {...common}>
          <path d="M16 19v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="3" />
          <path d="M22 19v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" />
        </svg>
      );
    case "work": // briefcase
      return (
        <svg {...common}>
          <rect x="3" y="7" width="18" height="13" rx="2" />
          <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18" />
        </svg>
      );
    case "clash": // alert-circle
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v4M12 16h.01" />
        </svg>
      );
  }
}

// ---- 結果セクション見出し (/me の丸数字見出しと同じ文法) -------------------

// 見出しは /me (自己診断結果) と同じ 16P 風: 枠線の丸数字 + 大きめ太字タイトル。
function SectionHeading({ n, title }: { n: number; title: string }) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <span
        aria-hidden="true"
        className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border-[3px] text-lg font-black"
        style={{ borderColor: NAVY, color: NAVY }}
      >
        {n}
      </span>
      <h2
        className="text-[30px] font-black leading-tight md:text-[36px]"
        style={{ color: NAVY }}
      >
        {title}
      </h2>
    </div>
  );
}

// ---- 詳細ブロック (バランス / いいところ / 注意 / シーン別) ----------------
// ★将来の購入ゲート単位。%＋★＋サマリー(無料側)とは独立させ、後から
//   購入フラグでこのコンポーネントごとラップできるようにしてある (今回はゲートなし・常時表示)。

// 5軸メーター。/me の BigFiveDivergingBars と同じ視覚言語 (軸色レール + 白丸マーカー +
// 「軸名: %(軸色) 判定」)。ただし相性スコアは 0..1 の一方向 (高いほど噛み合う) なので
// 発散ではなく左→右のフィルにする。軸色は /me と対応させて統一感を出す。
const AXIS_META_VIEW: {
  key: AxisKey;
  label: Record<AppResultLocale, string>;
  color: string;
}[] = [
  { key: "A", label: { ja: "思いやり", ko: "배려", en: "Consideration", id: "Kepedulian" }, color: "#33A474" },
  {
    key: "N",
    label: { ja: "情緒の安定", ko: "정서적 안정", en: "Emotional balance", id: "Keseimbangan emosi" },
    color: "#F25E62",
  },
  { key: "O", label: { ja: "価値観", ko: "가치관", en: "Values", id: "Nilai" }, color: "#E4AE3A" },
  {
    key: "C",
    label: { ja: "生活リズム", ko: "생활 리듬", en: "Daily rhythm", id: "Ritme harian" },
    color: "#88619A",
  },
  {
    key: "E",
    label: { ja: "社交バランス", ko: "사교 균형", en: "Social balance", id: "Keseimbangan sosial" },
    color: "#4298B4",
  },
];

// スコア(0..1)→ 判定ラベル。ネガティブに寄せず、低い側も「補い合い」と前向きに。
function matchLabel(v: number, locale: AppResultLocale): string {
  const p = v * 100;
  if (p >= 85) return aishoText(locale, "ぴったり", "찰떡", "Excellent match", "Sangat cocok");
  if (p >= 65) return aishoText(locale, "かみ合う", "잘 맞음", "Works well", "Cocok");
  if (p >= 45) return aishoText(locale, "まあまあ", "무난함", "Balanced", "Seimbang");
  return aishoText(locale, "補い合い", "서로 보완", "Complementary", "Saling melengkapi");
}

// 相性度(%)→ 総評リードの言い回し。「〇〇と〇〇の相性は{これ}」と続く。
function percentLead(p: number, locale: AppResultLocale): string {
  if (p >= 90) return aishoText(locale, "文句なしに良好です", "의심할 여지 없이 좋아요", "exceptionally strong", "sangat kuat");
  if (p >= 75) return aishoText(locale, "かなり良好です", "꽤 좋아요", "very strong", "kuat");
  if (p >= 60) return aishoText(locale, "なかなか良好です", "제법 좋아요", "naturally compatible", "cocok secara alami");
  if (p >= 45) return aishoText(locale, "歩み寄り次第でぐっと良くなります", "서로 맞춰 갈수록 훨씬 좋아져요", "stronger with mutual adjustment", "semakin kuat dengan penyesuaian bersama");
  return aishoText(locale, "一筋縄ではいかないぶん、学びが大きい関係です", "쉽지는 않지만 그만큼 배울 점이 많아요", "challenging, with plenty to learn", "menantang, tetapi memberi banyak pelajaran");
}

// ★PR4: SCENE_AXES / sceneVerdict はサーバ (/api/aisho/scenes) へ移設。
//   ④本文 (verdict + text) はクライアントで生成せず、ゲート応答からのみ受け取る。

// 静的な4見出し (SceneKey ごと・内容非依存)。ロック中も「4場面ある」ことを
// 見出しで見せ、本文だけゲートする (見出しは無料・本文だけ課金)。
const SCENE_ORDER: {
  key: SceneKey;
  label: Record<AppResultLocale, string>;
}[] = [
  { key: "love", label: { ja: "恋愛では", ko: "연애에서는", en: "In love", id: "Dalam cinta" } },
  { key: "friend", label: { ja: "友情では", ko: "우정에서는", en: "As friends", id: "Sebagai teman" } },
  { key: "work", label: { ja: "一緒に働くと", ko: "함께 일하면", en: "At work", id: "Di tempat kerja" } },
  {
    key: "clash",
    label: { ja: "すれ違うとき", ko: "엇갈릴 때", en: "When you clash", id: "Saat berselisih" },
  },
];

// ロック時の丸バッジのリング色 (MBTI 風・場面ごとに色分け)。
const SCENE_RING: Record<SceneKey, string> = {
  love: "#E0559A",
  friend: "#4AA3D8",
  work: "#E0A83F",
  clash: "#9377CC",
};

// 相性診断全体のサーバゲート応答。locked=true は結果を表示しない (未課金/匿名)。
// unlocked 時だけ、シーン別本文も同じ応答に含める。
type ScenesResponse = {
  locked: boolean;
  scenes?: { key: SceneKey; label: string; text: string }[];
  // 未課金かつログイン中のとき、本人の owner_token (課金CTAへ渡す)。匿名は null/未定義。
  ownerToken?: string | null;
};

function AishoResultLock({ locale }: { locale: AppResultLocale }) {
  const isKorean = locale === "ko";
  const isEnglish = locale === "en";
  const isIndonesian = locale === "id";
  const lockedSections = isKorean
    ? ["궁합 등급", "두 사람의 균형", "두 사람의 좋은 점", "상황별 궁합", "주의할 점"]
    : isEnglish
      ? ["Compatibility rank", "How you balance each other", "What works well", "Four situations", "What needs care"]
      : isIndonesian
        ? ["Peringkat kecocokan", "Keseimbangan berdua", "Hal yang berjalan baik", "Empat situasi", "Hal yang perlu dijaga"]
    : ["相性ランク", "ふたりのバランス", "ふたりのいいところ", "シーン別の相性", "ここだけ注意"];

  return (
    <section className="py-10 md:py-16" aria-labelledby="aisho-result-lock-title">
      <div className="mx-auto max-w-[680px] rounded-3xl border-2 border-[#F3D6E2] bg-white px-5 py-8 text-center shadow-[0_12px_36px_rgba(46,46,92,0.10)] md:px-10 md:py-11">
        <span
          className="mx-auto flex h-16 w-16 items-center justify-center rounded-full text-white shadow-[0_8px_20px_rgba(209,78,134,0.24)]"
          style={{ background: "#D14E86" }}
          aria-hidden="true"
        >
          <svg
            width="30"
            height="30"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="4" y="10" width="16" height="11" rx="2.5" />
            <path d="M8 10V7a4 4 0 0 1 8 0v3" />
          </svg>
        </span>
        <h1
          id="aisho-result-lock-title"
          className="mt-5 text-[24px] font-black leading-tight md:text-[30px]"
          style={{ color: NAVY }}
        >
          {isKorean ? "궁합 진단 결과가 잠겨 있어요" : isEnglish ? "Your compatibility result is locked" : isIndonesian ? "Hasil kecocokan Anda terkunci" : "相性診断の結果はロック中です"}
        </h1>
        <p className="mx-auto mt-3 max-w-[520px] text-[14px] font-bold leading-[1.75] text-[#6A6A7C] md:text-[16px]">
          {isKorean
            ? "완전판 · 한 번만 결제하면 두 사람의 궁합 진단 결과를 모두 읽을 수 있어요."
            : isEnglish
              ? "The Complete Edition unlocks the full compatibility result for this pair."
              : isIndonesian
                ? "Edisi Lengkap membuka seluruh hasil kecocokan pasangan ini."
              : "全部入り・買い切りで、ふたりの相性診断の結果をすべて読むことができます。"}
        </p>
        <ul className="mx-auto mt-6 grid max-w-[520px] grid-cols-2 gap-2.5 text-left md:gap-3">
          {lockedSections.map((label) => (
            <li
              key={label}
              className="flex min-h-12 items-center gap-2 rounded-2xl bg-[#FAF2F6] px-3 py-2.5 text-[12px] font-black text-[#4A4A68] md:text-[14px]"
            >
              <span className="shrink-0 text-[#D14E86]" aria-hidden="true">
                🔒
              </span>
              <span>{label}</span>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => scrollToPaywall("aisho_result")}
          className="mx-auto mt-7 inline-flex items-center justify-center rounded-full px-10 py-3.5 text-[15px] font-black text-white shadow-[0_4px_0_#1b1b3e] transition-all hover:translate-y-0.5 hover:shadow-[0_2px_0_#1b1b3e] active:translate-y-1 active:shadow-[0_0_0_#1b1b3e] md:text-[16px]"
          style={{ background: NAVY }}
        >
          {isKorean ? "지금 잠금 해제" : isEnglish ? "Unlock now" : isIndonesian ? "Buka sekarang" : "今すぐロックを解除"}
        </button>
      </div>
    </section>
  );
}

function AishoResultGate({
  a,
  b,
  onGateChange,
  locale,
  previewMode = false,
}: {
  a: ThirtyTwoTypeId;
  b: ThirtyTwoTypeId;
  locale: AppResultLocale;
  previewMode?: boolean;
  onGateChange?: (gate: {
    locked: boolean | null;
    ownerToken: string | null;
  }) => void;
}) {
  const pairKey = `${a}__${b}`;
  const [gateState, setGateState] = useState<{
    key: string;
    resp: ScenesResponse;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    let tokenQuery = "";
    try {
      const token = localStorage.getItem("torisetsu_owner_token");
      if (token) tokenQuery = `&owner_token=${encodeURIComponent(token)}`;
    } catch {
      // localStorage 不可環境は session のみで判定する。
    }

    fetch(
      `/api/aisho/scenes?a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}&locale=${locale}${tokenQuery}${previewMode ? "&preview=1" : ""}`,
    )
      .then((res) =>
        res.ok
          ? (res.json() as Promise<ScenesResponse>)
          : ({ locked: true } as ScenesResponse),
      )
      .then((resp) => {
        if (!cancelled) setGateState({ key: pairKey, resp });
      })
      .catch(() => {
        if (!cancelled) setGateState({ key: pairKey, resp: { locked: true } });
      });

    return () => {
      cancelled = true;
    };
  }, [a, b, locale, pairKey, previewMode]);

  const gateData = gateState?.key === pairKey ? gateState.resp : null;
  const locked = gateData?.locked ?? null;
  const ownerToken = gateData?.ownerToken ?? null;
  useEffect(() => {
    onGateChange?.({ locked, ownerToken });
  }, [locked, ownerToken, onGateChange]);

  if (!gateData) {
    return (
      <div className="flex min-h-[360px] items-center justify-center" role="status">
        <p className="text-sm font-bold" style={{ color: INACTIVE }}>
          {aishoText(locale, "結果を確認中...", "결과를 확인하고 있어요…", "Checking your result…", "Memeriksa hasilmu…")}
        </p>
      </div>
    );
  }

  if (gateData.locked) return <AishoResultLock locale={locale} />;

  return <ResultBlock a={a} b={b} sceneData={gateData} locale={locale} />;
}

function CompatDetail({
  a,
  b,
  sceneData,
  locale,
}: {
  a: ThirtyTwoTypeId;
  b: ThirtyTwoTypeId;
  locale: AppResultLocale;
  sceneData: ScenesResponse;
}) {
  const r = useMemo(() => compat(a, b, locale), [a, b, locale]);
  const isKorean = locale === "ko";
  const isEnglish = locale === "en";
  const isIndonesian = locale === "id";
  const sceneUnlocked = sceneData?.locked === false;
  const sceneByKey = useMemo(() => {
    const m = new Map<SceneKey, string>();
    sceneData?.scenes?.forEach((s) => m.set(s.key, s.text));
    return m;
  }, [sceneData]);
  // /me と同じ本文タイポ (body-gothic・濃色・17px)。段落はこの class を使い回す。
  const PROSE =
    "body-gothic text-[#1A1A1A] font-normal text-[16px] md:text-[17px] leading-[1.7]";
  const nameA = typeEssence(a, locale);
  const nameB = typeEssence(b, locale);
  return (
    // 幅は自己診断結果 (/me) と同じ親 (max-w-[1080px]) いっぱいまで使う (旧 640 撤廃)。
    // pb: 最後の ④ と、main 外の課金カードの間に余白を確保。
    <div className="mx-auto mt-8 w-full space-y-9 pb-6 md:space-y-11 md:pb-10">
      {/* ⓪ 相性の総評 (長文リード)。★・サマリー・%バッジは廃し、compat の
          summary/percent/goods を地の文へ織り込んで「〇〇と〇〇の相性は〜」から
          始まる長めの文章にする。 */}
      <div>
        <p className={PROSE}>
          {isEnglish
            ? `The connection between “${nameA}” and “${nameB}” is ${percentLead(r.percent, locale)}. Their compatibility score is ${r.percent}%, making them ${r.summary.toLowerCase()}. The number reflects several concrete reasons this relationship can keep growing.`
            : isKorean
            ? `‘${nameA}’ 유형과 ‘${nameB}’ 유형의 궁합은 ${percentLead(r.percent, locale)}. 궁합 점수는 ${r.percent}%예요. 한마디로 ‘${r.summary}’${r.summary.endsWith("사람") ? "이라고" : "라고"} 할 수 있어요. 숫자만이 아니라 두 사람의 관계에는 오래 이어질 만한 이유가 분명히 있어요.`
            : isIndonesian
              ? `Hubungan antara “${nameA}” dan “${nameB}” ${percentLead(r.percent, locale)}. Skor kecocokannya ${r.percent}%: ${r.summary.toLowerCase()}. Angka ini mencerminkan alasan nyata mengapa hubungan mereka dapat terus berkembang.`
              : `「${nameA}」と「${nameB}」の相性は、${percentLead(r.percent, locale)}。相性度は${r.percent}%で、ひとことで言うと「${r.summary}」です。この数字は、ふたりの性格を5つの視点で照らし合わせて出しています。`}
        </p>
        <p className={`${PROSE} mt-4`}>
          {isEnglish
            ? "Together, they can often feel natural without forcing themselves to match. The five views below—consideration, emotional balance, values, daily rhythm, and social balance—show where that ease comes from and where a little care helps."
            : isKorean
            ? "그래서 함께 있을 때 있는 그대로 편안하고, 억지로 맞추지 않아도 좋은 시간이 이어지기 쉬워요. 물론 오래 사이좋게 지내려면 작은 요령도 필요해요. 이제 배려, 정서, 가치관, 생활 리듬, 사교 균형의 다섯 관점에서 두 사람의 궁합을 조금 더 자세히 살펴볼게요."
            : isIndonesian
              ? "Bersama-sama, keduanya dapat merasa alami tanpa memaksa diri untuk selalu sama. Lima sudut pandang berikut menunjukkan sumber kenyamanan itu sekaligus bagian yang membutuhkan sedikit perhatian."
              : "似ているところは心地よさに、違うところは補い合いにつながります。どちらにも、長く仲よくいるためのコツがあります。ここからは、思いやり・情緒・価値観・生活リズム・社交バランスの5つの視点で、ふたりの相性をくわしく見ていきます。"}
        </p>
      </div>

      {/* ① ふたりのバランス (5軸メーター・/me の BigFiveDivergingBars と同じ見た目) */}
      <section>
        <SectionHeading
          n={1}
          title={isKorean ? "두 사람의 균형" : isEnglish ? "How you balance each other" : isIndonesian ? "Keseimbangan kalian" : "ふたりのバランス"}
        />
        <div className="space-y-6 rounded-2xl border border-[#E3E6F5] bg-white p-5 md:p-7">
          {AXIS_META_VIEW.map(({ key, label: labels, color }) => {
            const v = r.s[key];
            // グラフの数字は表示専用の値 (キリの良い数字ばかりにしない)。判定の言葉は元の点数で決める。
            const pct = r.display[key];
            const label = labels[locale];
            const lab = matchLabel(v, locale);
            return (
              <div key={key}>
                <span className="sr-only">{`${label}：${lab} ${pct}%`}</span>
                {/* 上段: 軸名: %(軸色) 判定 */}
                <div
                  aria-hidden="true"
                  className="mb-2 flex items-baseline gap-1.5"
                >
                  <span className="text-[15px] font-bold" style={{ color: NAVY }}>
                    {label}:
                  </span>
                  <span
                    className="text-[15px] font-black tabular-nums"
                    style={{ color }}
                  >
                    {pct}%
                  </span>
                  <span className="text-[15px] font-bold" style={{ color: NAVY }}>
                    {lab}
                  </span>
                </div>
                {/* 中段: 左→右の一方向フィル + 白丸マーカー */}
                <div aria-hidden="true" className="relative h-4 w-full">
                  <div
                    className="absolute inset-0 overflow-hidden rounded-full"
                    style={{ background: `${color}2E` }}
                  >
                    <div
                      className="absolute left-0 top-0 h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, background: color }}
                    />
                  </div>
                  <div
                    className="absolute top-1/2 h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-md transition-all duration-500"
                    style={{ left: `${pct}%`, border: `4px solid ${color}` }}
                  />
                </div>
                {/* 下段: 両端ラベル (どちらも前向き表現) */}
                <div
                  aria-hidden="true"
                  className="mt-1.5 flex justify-between text-[12px] font-bold leading-tight"
                  style={{ color: `${NAVY}8C` }}
                >
                  <span>{isKorean ? "서로 보완" : isEnglish ? "Complementary" : isIndonesian ? "Saling melengkapi" : "補い合う"}</span>
                  <span>{isKorean ? "찰떡" : isEnglish ? "Excellent match" : isIndonesian ? "Sangat cocok" : "ぴったり"}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ② ふたりのいいところ (goods を /me 風の地の文で) */}
      <section>
        <SectionHeading
          n={2}
          title={isKorean ? "두 사람의 좋은 점" : isEnglish ? "What works well" : isIndonesian ? "Hal baik dari hubungan kalian" : "ふたりのいいところ"}
        />
        <p className={PROSE}>
          {isEnglish
            ? `There are clear reasons these two can feel comfortable together. ${r.goods[0]}`
            : isKorean
            ? `두 사람이 함께 있을 때 편안한 데에는 분명한 이유가 있어요. ${r.goods[0]}`
            : isIndonesian
              ? `Ada alasan yang jelas mengapa kalian dapat merasa nyaman bersama. ${r.goods[0]}`
            : `ふたりがいっしょにいて心地いいのには、理由があります。${r.goods[0]}`}
        </p>
        <p className={`${PROSE} mt-3`}>{r.goods[1]}</p>
      </section>

      {/* ③ シーン別の相性 (恋愛/友情/働く/すれ違い)。★PR4: 課金ゲート。
          見出し(4場面)は常に表示し「4場面ぶんの相性がある」ことを予告。
          本文だけをサーバゲート → 未課金/匿名は本文をぼかしダミー(実本文なし)にし、
          最下部の課金カードへスライドする「ぜんぶ、ひらく →」を出す。
          ①②④・相性度・ランクは触っていない (全員無料=バイラル核)。 */}
      <section>
        <SectionHeading
          n={3}
          title={isKorean ? "상황별 궁합" : isEnglish ? "Compatibility in four situations" : isIndonesian ? "Kecocokan dalam empat situasi" : "シーン別の相性"}
        />
        {sceneUnlocked ? (
          /* ===== 課金済: 各場面の本文 ===== */
          <div className="mt-6 space-y-7">
            {SCENE_ORDER.map((s) => (
              <div key={s.key}>
                <div
                  className="mb-1.5 flex items-center gap-1.5 text-[18px] font-black"
                  style={{ color: NAVY }}
                >
                  <SceneIcon scene={s.key} />
                  <span>{s.label[locale]}</span>
                </div>
                <p className={PROSE}>{sceneByKey.get(s.key)}</p>
              </div>
            ))}
          </div>
        ) : (
          /* ===== 未課金/読込中: 4場面の丸ロックバッジ + 解除案内を1枚のカードに (MBTI 風) ===== */
          <div className="mt-7 rounded-3xl border-2 border-[#F3D6E2] bg-white px-5 py-7 shadow-[0_12px_36px_rgba(46,46,92,0.10)] md:px-9 md:py-8">
            {/* 4場面の丸ロックバッジ */}
            <div className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-4">
              {SCENE_ORDER.map((s) => (
                <div
                  key={s.key}
                  className="flex flex-col items-center text-center"
                >
                  <div
                    className="flex h-20 w-20 items-center justify-center rounded-full border-[3px] bg-white md:h-[96px] md:w-[96px]"
                    style={{ borderColor: SCENE_RING[s.key] }}
                  >
                    <svg
                      width="28"
                      height="28"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke={SCENE_RING[s.key]}
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="4" y="10" width="16" height="11" rx="2.5" />
                      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                    </svg>
                  </div>
                  <span
                    className="mt-2.5 text-[13px] font-black leading-tight md:text-[14px]"
                    style={{ color: NAVY }}
                  >
                    {s.label[locale]}
                  </span>
                </div>
              ))}
            </div>

            {/* ロック確定時のみ 区切り線 + 解除案内 (読込中は課金済ちらつき防止で出さない)。
                押すと最下部の課金カードへスライド (scrollToPaywall)。 */}
            {sceneData?.locked === true && (
              <>
                {/* 区切り線 + 中央のロックバッジ */}
                <div className="relative mx-auto my-7 max-w-[440px]">
                  <div className="h-px w-full bg-[#F0DBE5]" />
                  <span
                    className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-white"
                    style={{ background: "#D14E86" }}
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
                      aria-hidden="true"
                    >
                      <rect x="4" y="10" width="16" height="11" rx="2.5" />
                      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                    </svg>
                  </span>
                </div>

                {/* 今すぐロックを解除 */}
                <div className="text-center">
                  <p
                    className="text-[21px] font-black md:text-[24px]"
                    style={{ color: NAVY }}
                  >
                    {isKorean ? "지금 잠금 해제" : isEnglish ? "Unlock now" : isIndonesian ? "Buka sekarang" : "今すぐロックを解除"}
                  </p>
                  {/* PC は1行 (whitespace-nowrap)、SP は2行に自然折り返し。 */}
                  <p className="mx-auto mt-2 max-w-[300px] text-[13px] font-bold leading-relaxed text-[#6A6A7C] md:max-w-none md:whitespace-nowrap md:text-[14px]">
                    {isKorean
                      ? "모든 결과를 열고 연애·우정·일·엇갈림, 네 가지 상황 속 두 사람의 궁합을 확인해 보세요."
                      : isEnglish
                        ? "Unlock the full result to explore love, friendship, work, and moments of conflict."
                        : isIndonesian
                          ? "Buka seluruh hasil untuk membaca kecocokan kalian dalam cinta, pertemanan, pekerjaan, dan saat terjadi benturan."
                        : "全解放して、恋愛・友情・仕事・すれ違い──4場面ぶんのふたりの相性を読もう。"}
                  </p>
                  <button
                    type="button"
                    onClick={() => scrollToPaywall("aisho_scene")}
                    className="mx-auto mt-5 inline-flex items-center justify-center rounded-full px-10 py-3 text-[15px] font-black text-white shadow-[0_4px_0_#1b1b3e] transition-all hover:translate-y-0.5 hover:shadow-[0_2px_0_#1b1b3e] active:translate-y-1 active:shadow-[0_0_0_#1b1b3e]"
                    style={{ background: NAVY }}
                  >
                    {isKorean ? "지금 확인하기" : isEnglish ? "View the full result" : isIndonesian ? "Lihat hasil lengkap" : "今すぐアクセス"}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </section>

      {/* ④ ここだけ注意 (caution を前後の一言で挟んで文章量を足す) */}
      <section>
        <SectionHeading
          n={4}
          title={isKorean ? "이것만은 주의" : isEnglish ? "What needs care" : isIndonesian ? "Hal yang perlu dijaga" : "ここだけ注意"}
        />
        <p className={PROSE}>
          {isEnglish
            ? `Even a strong match needs care to stay comfortable over time. Close pairs can become so relaxed that they miss small misunderstandings. ${r.caution}`
            : isKorean
            ? `아무리 궁합이 좋아도 오래 편안하게 지내기 위한 요령은 있어요. 오히려 가까운 두 사람일수록 거리낌이 없어져 작은 엇갈림을 놓치기 쉬워요. ${r.caution}`
            : isIndonesian
              ? `Seberapa baik pun kecocokan kalian, tetap ada cara untuk menjaga hubungan agar nyaman dalam jangka panjang. Justru karena sudah dekat, kesalahpahaman kecil lebih mudah terlewat. ${r.caution}`
            : `どんなに相性がよくても、長く心地よくいるためのコツがあります。仲がいいふたりほど、遠慮がなくなって小さなすれ違いを見落とします。${r.caution}`}
        </p>
        <p className={`${PROSE} mt-3`}>
          {isEnglish
            ? "Do not store discomfort until it becomes resentment. Naming a small concern early makes it easier to understand each other before it grows. Expecting the other person to notice without being told can slowly create distance; a few honest words usually protect what already works well."
            : isKorean
            ? "중요한 건 참고 쌓아 두지 않는 거예요. 불편함이 작을 때 “나는 이렇게 느꼈어”라고 가볍게 말해 두면 크게 꼬이기 전에 자연스럽게 풀려요. 반대로 “말하지 않아도 알아줬으면 좋겠어”가 계속되면 아무리 좋은 궁합도 조금씩 어긋날 수 있어요. 이것만 기억해도 두 사람의 장점은 훨씬 자연스럽게 드러날 거예요."
            : isIndonesian
              ? "Yang penting adalah tidak menumpuk ketidaknyamanan. Saat masalah masih kecil, katakan dengan ringan, ‘Aku merasa seperti ini,’ agar kalian dapat meluruskannya sebelum membesar. Mengharapkan pasangan memahami tanpa diberi tahu perlahan dapat menciptakan jarak. Beberapa kata yang jujur biasanya cukup untuk menjaga hal baik yang sudah kalian miliki."
            : "大事なのは、我慢して溜め込まないことです。違和感は小さいうちに「こう感じたんだよね」と軽く言葉にしてください。大きくこじれる前に、自然とほどけます。逆に「言わなくても察してほしい」を続けると、どんなにいい相性でも少しずつずれていきます。ここさえ頭の片隅に置いておけば、ふたりの良さはもっと素直に出てきます。"}
        </p>
      </section>
    </div>
  );
}

// ---- 結果ブロック ---------------------------------------------------------
// /me ヒーローと同じ文法: グループ色の全幅帯 + 白抜きの大% + 斜めカットで白へ接続。

function ResultBlock({
  a,
  b,
  sceneData,
  locale,
}: {
  a: ThirtyTwoTypeId;
  b: ThirtyTwoTypeId;
  locale: AppResultLocale;
  sceneData: ScenesResponse;
}) {
  const r = useMemo(() => compat(a, b, locale), [a, b, locale]);
  const isKorean = locale === "ko";
  const isEnglish = locale === "en";
  const isIndonesian = locale === "id";
  const [band0, band1] = HERO_BAND;
  // 淡いピンク帯なのでドットは白ではなく濃いローズを薄く乗せる。
  const dotColor = "rgba(214,120,158,0.35)";
  const rankImg = rankImagePath(r.rank);
  return (
    <section>
      {/* ===== ヒーロー帯 (全幅・単一ピンク・斜めカット) ===== */}
      <div
        className="relative mx-[calc(50%-50vw)] w-screen overflow-hidden"
        style={{
          background: `linear-gradient(105deg, ${band0} 0%, ${band1} 100%)`,
        }}
      >
        {/* 上部中央の放射状グロー + フェルトドット (/me と同じ装飾) */}
        {/* グローは控えめに (強すぎると帯上部が白飛びして白ラベルが読めなくなる) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[240px]"
          style={{
            background:
              "radial-gradient(ellipse at top center, rgba(255,255,255,0.28) 0%, transparent 60%)",
          }}
        />
        <span aria-hidden="true" className="pointer-events-none absolute rounded-full" style={{ background: dotColor, width: 10, height: 10, top: "14%", left: "7%" }} />
        <span aria-hidden="true" className="pointer-events-none absolute rounded-full" style={{ background: dotColor, width: 7, height: 7, top: "40%", left: "12%" }} />
        <span aria-hidden="true" className="pointer-events-none absolute rounded-full" style={{ background: dotColor, width: 12, height: 12, top: "18%", right: "8%" }} />
        <span aria-hidden="true" className="pointer-events-none absolute rounded-full" style={{ background: dotColor, width: 7, height: 7, top: "52%", right: "13%" }} />

        {/* SP: 「二人の相性」ラベル → ランク画像の縦積み・中央寄せ。
            PC: 左に大きな「二人の相性」テキスト / 右にランク画像の横並び。
            ランク画像が未配置のあいだは大きな文字バッジにフォールバックする。 */}
        <div className="relative mx-auto flex max-w-[1080px] flex-col items-center px-4 pt-8 pb-6 text-center md:flex-row md:justify-between md:gap-8 md:px-8 md:pt-12 md:pb-8 md:text-left">
          <div className="min-w-0">
            <p className="text-[24px] font-black tracking-[0.22em] text-white md:text-[60px] md:leading-[1.2] md:tracking-[0.04em]">
              {isKorean ? "두 사람의 궁합" : isEnglish ? "Your compatibility" : isIndonesian ? "Kecocokan kalian" : "ふたりの相性"}
            </p>
            {/* 誰と誰の結果か + 相性度 (1行)。見出しと同じ白文字 */}
            <p
              data-aisho-pair
              className="mt-2 flex flex-wrap items-baseline justify-center gap-x-3 gap-y-1 text-[16px] font-black leading-tight text-white md:mt-4 md:justify-start md:text-[24px]"
            >
              <span>
                {typeEssence(a, locale)}
                <span className="mx-1.5 font-bold opacity-80">×</span>
                {typeEssence(b, locale)}
              </span>
              <span>
                {isKorean ? "궁합 점수 " : isEnglish ? "Match " : isIndonesian ? "Kecocokan " : "相性度"}
                <span className="ml-0.5 text-[20px] md:text-[30px]">{r.percent}</span>%
              </span>
            </p>
          </div>
          <div data-aisho-rank className="mt-4 md:mt-0 md:shrink-0">
            {/* 透過 PNG (装飾) は dev のみ unoptimized で直接配信する
                (dev の画像 optimizer がこの手の PNG で固まるため)。本番は最適化して転送量を抑える。 */}
            {rankImg ? (
              <SmoothImage
                src={rankImg}
                alt={
                  isKorean
                    ? `궁합 등급 ${r.rank}`
                    : isEnglish
                      ? `Compatibility rank ${r.rank}`
                      : isIndonesian
                        ? `Peringkat kecocokan ${r.rank}`
                      : `相性ランク ${r.rank}`
                }
                width={AISHO_RANK_IMAGE_DIMENSIONS[r.rank].width}
                height={AISHO_RANK_IMAGE_DIMENSIONS[r.rank].height}
                sizes="(min-width: 1077px) 560px, (min-width: 768px) 52vw, (min-width: 625px) 500px, 80vw"
                unoptimized={UNOPTIMIZED_IN_DEV}
                priority
                className="w-[80vw] max-w-[500px] md:w-[560px] md:max-w-[52vw] object-contain"
              />
            ) : (
              <span
                className="block text-[52vw] md:text-[280px] font-black leading-none"
                style={{ color: HERO_TEXT }}
              >
                {r.rank}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* --- 詳細 (将来ゲート単位・今回は常時表示) --- */}
      <CompatDetail
        a={a}
        b={b}
        sceneData={sceneData}
        locale={locale}
      />
    </section>
  );
}

// ---- グループ別グリッド ---------------------------------------------------

function TypeGrid({
  onPick,
  selected,
  locale,
}: {
  onPick: (id: ThirtyTwoTypeId) => void;
  selected: Set<string>;
  locale: AppResultLocale;
}) {
  const grouped = useMemo(
    () =>
      GROUP_META.map((g) => ({
        ...g,
        ids: ALL_IDS.filter((id) => thirtyTwoGroup(id) === g.key),
      })),
    [],
  );

  return (
    // 全幅色帯をそのまま積む (帯どうしの境界は水平)。
    <div className="mt-10 md:mt-14">
      {grouped.map((g, gi) => {
        const isLast = gi === grouped.length - 1;
        const label = groupLabel(g.key, locale);
        return (
          <section
            key={g.key}
            id={sectionId(g.key)}
            aria-label={
              locale === "ko" ? `${label} 그룹` : locale === "en" ? `${label} group` : locale === "id" ? `Kelompok ${label}` : `${label}グループ`
            }
            className="relative mx-[calc(50%-50vw)] w-screen"
            style={{ backgroundColor: BAND_COLOR[g.key] }}
          >
            {/* 列数は 2列 (SP) / 4列 (md 以上) のみ。1行8枚や3列は不自然なので使わず、
                画面幅にはカードの大きさ (可変カラム幅 + 大画面は max-w 拡大) で追従する */}
            {/* 最終帯はページ末尾 (下の白を無くし紫で終える) なので、
                固定ボトムナビに最終行が隠れないぶんの下余白を足す */}
            <div
              className={`mx-auto max-w-[1080px] px-4 md:px-8 2xl:max-w-[1400px] pt-9 md:pt-11 ${
                isLast ? "pb-20 md:pb-24" : "pb-12 md:pb-14"
              }`}
            >
              <h2
                className="font-black text-[28px] md:text-[36px] leading-none mb-4 md:mb-5"
                style={{ color: DARK_COLOR[g.key] }}
              >
                {locale === "ko" ? `${label} 그룹` : locale === "en" ? `${label} group` : locale === "id" ? `Kelompok ${label}` : `${label}グループ`}
              </h2>
              {/* 行間 (gap-y) は頭のはみ出し (約16px) が上のカードに触れない広さにする */}
              <div className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-4 md:gap-x-4 md:gap-y-7">
                {g.ids.map((id) => {
                  const isSel = selected.has(id);
                  const thumb = faceImagePath(id);
                  if (thumb.isFace) {
                    /* 顔ズーム版 (透過): 台座は置かず、キャラの頭を白カードの
                       上端からはみ出させる (背面のグループ色帯に頭が重なる)。
                       体の四角い切れ目はカード下端に揃えて見えなくする。
                       画像の左端はカードの角丸 (r=16px) が終わる x=16px に置き、
                       下端フラッシュでも角がカード外にはみ出さないようにする。 */
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onPick(id)}
                        disabled={isSel}
                        aria-pressed={isSel}
                        className="relative flex h-[60px] md:h-[68px] items-center rounded-2xl bg-white pl-[96px] md:pl-[112px] pr-3 text-left transition-opacity shadow-[0_2px_10px_rgba(42,58,92,0.08)]"
                        style={{
                          border: isSel
                            ? `2px solid ${NAVY}`
                            : "2px solid transparent",
                          opacity: isSel ? 0.45 : 1,
                        }}
                      >
                        <SmoothImage
                          src={thumb.src}
                          alt={typeEssence(id, locale)}
                          width={168}
                          height={168}
                          sizes="(min-width: 768px) 84px, 72px"
                          className="absolute bottom-0 left-4 w-[72px] md:w-[84px] max-w-none"
                        />
                        {/* 役職名は画像を除いた残り幅の中央に置く */}
                        <span
                          className="flex-1 text-center font-black text-sm md:text-[15px] leading-tight"
                          style={{ color: NAVY }}
                        >
                          {typeEssence(id, locale)}
                        </span>
                      </button>
                    );
                  }
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onPick(id)}
                      disabled={isSel}
                      aria-pressed={isSel}
                      className="rounded-2xl bg-white flex items-center gap-3 px-3 py-2 md:px-4 md:py-3 transition-opacity text-left shadow-[0_2px_10px_rgba(42,58,92,0.08)]"
                      style={{
                        border: isSel
                          ? `2px solid ${NAVY}`
                          : "2px solid transparent",
                        opacity: isSel ? 0.45 : 1,
                      }}
                    >
                      <SmoothImage
                        src={thumb.src}
                        alt={typeEssence(id, locale)}
                        width={96}
                        height={96}
                        sizes="(min-width: 768px) 64px, 56px"
                        className="w-14 h-14 md:w-16 md:h-16 rounded-xl object-cover shrink-0"
                      />
                      <span
                        className="font-black text-sm md:text-[15px] leading-tight"
                        style={{ color: NAVY }}
                      >
                        {typeEssence(id, locale)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}

// ---- 診断中の画面 ----------------------------------------------------------
// 長さは8秒。メッセージは2秒ずつ4つ。
const ANALYZING_MS = 8000;
// 終わったあと、診断中の画面が透けて結果が見えてくるまでの長さ。
const ANALYZING_FADE_MS = 900;
const ANALYZING_MESSAGE_DURATIONS_MS = [2000, 2000, 2000];
// チェックリストの代わりに、絵の中の「5つの視点」が順に付いていく。
const NO_STEPS: string[] = [];
const ANALYZING_COPY: Record<AppResultLocale, { messages: string[] }> = {
  ja: {
    messages: [
      "ふたりのタイプを読み込んでいます...",
      "思いやり・情緒・価値観を照らし合わせ中...",
      "生活リズム・社交バランスを分析...",
      "ふたりの相性をまとめています...",
    ],
  },
  ko: {
    messages: [
      "두 사람의 유형을 불러오고 있어요...",
      "배려・정서・가치관을 비교하고 있어요...",
      "생활 리듬・사교 균형을 분석하고 있어요...",
      "두 사람의 궁합을 정리하고 있어요...",
    ],
  },
  en: {
    messages: [
      "Loading both types...",
      "Comparing consideration, emotions, and values...",
      "Analyzing daily rhythm and social balance...",
      "Putting your compatibility together...",
    ],
  },
  id: {
    messages: [
      "Memuat kedua tipe...",
      "Membandingkan kepedulian, emosi, dan nilai...",
      "Menganalisis ritme harian dan keseimbangan sosial...",
      "Merangkum kecocokan kalian...",
    ],
  },
};

// ---- 本体 -----------------------------------------------------------------

function AishoInner({ locale }: { locale: AppResultLocale }) {
  const searchParams = useSearchParams();
  const isKorean = locale === "ko";
  const isEnglish = locale === "en";
  const isIndonesian = locale === "id";
  const previewMode =
    process.env.NODE_ENV !== "production" && searchParams.get("preview") === "1";
  // ④シーンのサーバゲート結果 (CompatDetail から通知)。
  //   locked: true=未課金 / false=課金済 / null=読込中 → 課金カードの出し分け。
  //   ownerToken: ログイン中なら本人トークン → 課金CTAに渡す (SPのCookie不在でも401→トップを回避)。
  const [aishoGate, setAishoGate] = useState<{
    locked: boolean | null;
    ownerToken: string | null;
  }>({ locked: null, ownerToken: null });
  // Stripe 決済完了直後 (?paid=1 / return_to='aisho' で戻ってきた)。webhook 反映前は
  // シーンがロックのままなので、PaidUnlockWatcher で「決済処理中...」を出して反映を待つ。
  const paidPending = searchParams.get("paid") === "1";
  // 反映ポーリング用の owner_token。session 由来 (aishoGate) を優先し、
  // Cookie が無い端末では localStorage (診断時に保存) へフォールバック。
  const [storedToken, setStoredToken] = useState<string | null>(null);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStoredToken(localStorage.getItem("torisetsu_owner_token"));
    } catch {
      // localStorage 不可環境はポーリング不可 (watcher を出さない)
    }
  }, []);
  const watcherToken = aishoGate.ownerToken ?? storedToken;
  // 2026-11-22 本人指示: 日本語版の相性ページは課金済みの人だけの画面にする（検索などから直接来た
  // 未課金の人に、ここで価格つきの課金カードを見せる導線を無くす）。未課金と確定したら、
  // 診断済みの人は自分の結果ページへ、未診断の人は診断ページへ送る。
  // 決済直後（?paid=1。反映待ち）と、権限を確認できなかったとき（通信失敗）は送らない。
  const entryAccess = useAishoEntryAccess(locale === "ja" && !previewMode && !paidPending);
  const leavingForFunnel = entryAccess.unlocked === false;
  useEffect(() => {
    if (!leavingForFunnel) return;
    window.location.replace(
      entryAccess.ownerToken ? `/me/${encodeURIComponent(entryAccess.ownerToken)}` : "/diagnosis",
    );
  }, [leavingForFunnel, entryAccess.ownerToken]);
  // 初期値は ?a=&b= から (遅延初期化。effect内setStateを避ける)
  const [slotA, setSlotA] = useState<ThirtyTwoTypeId | null>(() => {
    const a = searchParams.get("a");
    return isValid(a) ? a : null;
  });
  const [slotB, setSlotB] = useState<ThirtyTwoTypeId | null>(() => {
    const a = searchParams.get("a");
    const b = searchParams.get("b");
    return isValid(b) && b !== a ? b : null;
  });
  // 2枠そろっても即表示せず、「相性を見る」を押して初めて結果を出す（ワンクッション）。
  // 直リンク(?a=&b= 両方あり)は共有先で結果を見せたいので初期 revealed=true。
  const [revealed, setRevealed] = useState(() => {
    const a = searchParams.get("a");
    const b = searchParams.get("b");
    return isValid(a) && isValid(b) && a !== b;
  });
  // 選択操作で2枠そろった直後の「診断中...」演出 (直リンクでは出さない)。
  // ローカル確認用 (?preview=1 のときだけ): &analyzing=hold で診断中の画面を出したままにする。
  // &analyzing=1 は本番と同じ長さで再生して結果へ進む。
  const analyzingPreview = previewMode ? searchParams.get("analyzing") : null;
  const holdAnalyzing = analyzingPreview === "hold";
  const [analyzing, setAnalyzing] = useState(
    () => analyzingPreview === "hold" || analyzingPreview === "1",
  );
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (!analyzing || holdAnalyzing) return;
    const t = setTimeout(() => setLeaving(true), ANALYZING_MS);
    return () => clearTimeout(t);
  }, [analyzing, holdAnalyzing]);
  // 診断中の画面が終わったら、すぐ消さずにゆっくり透けさせて、下の結果をだんだん見せる。
  // 結果は「診断する」を押した時点で裏に出して読み込んでおく (startAnalyzing)。
  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => {
      setAnalyzing(false);
      setLeaving(false);
    }, ANALYZING_FADE_MS);
    return () => clearTimeout(t);
  }, [leaving]);
  // 結果を「だんだん出す」動きを付けるか。診断中の画面を通ったときだけ (直リンクでは付けない)。
  const [resultEnter, setResultEnter] = useState(() => analyzingPreview === "1");
  const startAnalyzing = useCallback(() => {
    setAnalyzing(true);
    setRevealed(true);
    setResultEnter(true);
  }, []);

  const bothFilled = slotA !== null && slotB !== null;
  const resultShown = bothFilled && revealed;
  const resultRef = useRef<HTMLDivElement>(null);

  // 選択変更で URL を書き換え (直リンク・シェア可)
  const syncUrl = useCallback((a: string | null, b: string | null) => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams();
    if (a) params.set("a", a);
    if (b) params.set("b", b);
    const qs = params.toString();
    window.history.replaceState(
      null,
      "",
      qs ? `${window.location.pathname}?${qs}` : window.location.pathname,
    );
  }, []);

  const selected = useMemo(() => {
    const s = new Set<string>();
    if (slotA) s.add(slotA);
    if (slotB) s.add(slotB);
    return s;
  }, [slotA, slotB]);

  const pick = useCallback(
    (id: ThirtyTwoTypeId) => {
      // 選ぶだけでは診断しない。2枠そろうと CTA「相性を見る」が押せるようになり、
      // 押した時に「診断中...」演出 → 結果表示。
      if (slotA === null) {
        setSlotA(id);
        syncUrl(id, slotB);
      } else if (slotB === null && id !== slotA) {
        setSlotB(id);
        syncUrl(slotA, id);
      }
    },
    [slotA, slotB, syncUrl],
  );

  const clearA = useCallback(() => {
    setSlotA(null);
    syncUrl(null, slotB);
    setRevealed(false);
    setAnalyzing(false);
    setResultEnter(false);
  }, [slotB, syncUrl]);

  const clearB = useCallback(() => {
    setSlotB(null);
    syncUrl(slotA, null);
    setRevealed(false);
    setAnalyzing(false);
    setResultEnter(false);
  }, [slotA, syncUrl]);

  // 結果が現れたらそこへスクロール（「相性を見る」tap・直リンク両対応）
  useEffect(() => {
    if (resultShown) {
      resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [resultShown]);

  // 送り出す直前は、相性の画面や課金カードを一瞬でも見せない。
  if (leavingForFunnel) return <main className="min-h-screen bg-white" aria-busy="true" />;

  // ===== 診断中の画面 =====
  // 自己診断の解析待ち画面 (DiagnosisAnalyzingLoader) と同じ部品を、ピンクで使う。
  // マスコットの代わりに、選んだ2キャラとハートを出す。
  const analyzingOverlay =
    analyzing && slotA && slotB ? (
      <div
        className="fixed inset-0 z-[60] overflow-y-auto transition-opacity ease-out"
        style={{
          opacity: leaving ? 0 : 1,
          transitionDuration: `${ANALYZING_FADE_MS}ms`,
          pointerEvents: leaving ? "none" : undefined,
        }}
        role="status"
        aria-live="polite"
      >
        <DiagnosisAnalyzingLoader
          theme="aisho"
          messages={ANALYZING_COPY[locale].messages}
          messageDurationsMs={ANALYZING_MESSAGE_DURATIONS_MS}
          steps={NO_STEPS}
          totalMs={ANALYZING_MS}
          visual={
            <AishoAnalyzingVisual
              a={{ src: heroImagePath(slotA), name: typeEssence(slotA, locale) }}
              b={{ src: heroImagePath(slotB), name: typeEssence(slotB, locale) }}
              axes={AXIS_META_VIEW.map((axis) => ({ label: axis.label[locale], color: axis.color }))}
              totalMs={ANALYZING_MS}
            />
          }
        />
      </div>
    ) : null;

  return (
    <>
    {analyzingOverlay}
    {isKorean ? <KoTopHeader /> : isEnglish ? <EnSiteHeader /> : <TopHeader locale={isIndonesian ? "id" : "ja"} />}
    <main className="min-h-screen overflow-x-clip bg-white">
      {/* コンテンツ幅は自己診断結果 (/me) と同じ max-w-[1080px] に揃える。
          結果表示中は /me 同様ヒーロー帯をヘッダー直下から始めるため上余白なし */}
      <div
        className={`max-w-[1080px] mx-auto px-4 md:px-8 ${
          resultShown ? "" : "pt-6 md:pt-10"
        }`}
      >
        {resultShown ? (
          /* ===== 結果モード (一覧は畳む) ===== */
          <>
            {/* scroll-mt は sticky ヘッダー (72px) の高さぶん確保する。
                足りないとヒーロー上部のラベルがヘッダーの裏に隠れる */}
            <div
              ref={resultRef}
              className={`scroll-mt-[72px] ${
                resultEnter && !(analyzing && !leaving) ? analyzingStyles.resultEnter : ""
              } ${analyzing && !leaving ? "invisible" : ""}`}
            >
              <AishoResultGate
                a={slotA}
                b={slotB}
                onGateChange={setAishoGate}
                locale={locale}
                previewMode={previewMode}
              />
            </div>
          </>
        ) : (
          /* ===== 選択モード ===== */
          <>
            {/* ヘッダー: 左=見出し / 右=ループ動画 (16P のセクション見出し文法)。
                SP は縦積み (見出し→動画→スロット)。 */}
            <header className="mb-7 md:mb-12 md:flex md:items-center md:gap-12">
              <div className="md:flex-1">
                <h1
                  className="font-black text-[29px] md:text-[36px] leading-[1.45] md:leading-[1.4]"
                  style={{ color: NAVY }}
                >
                  {isKorean ? (
                    <>
                      궁금한 그 사람과의
                      <br />
                      궁합을 알아봐요.
                    </>
                  ) : isEnglish ? (
                    <>
                      Choose two types and
                      <br className="md:hidden" />
                      explore their
                      <br className="hidden md:block" />
                      compatibility.
                    </>
                  ) : isIndonesian ? (
                    <>
                      Pilih dua tipe dan lihat
                      <br />kecocokan mereka.
                    </>
                  ) : (
                    <>
                      気になるあの子との
                      <br className="md:hidden" />
                      相性を、
                      <br className="hidden md:block" />
                      診断してみよう。
                    </>
                  )}
                </h1>
                <p
                  className="mt-2.5 text-[12.5px] md:text-sm font-bold"
                  style={{ color: INACTIVE }}
                >
                  {isKorean
                    ? "캐릭터 두 개만 고르면 돼요 · 내 진단 결과가 없어도 괜찮아요"
                    : isEnglish
                      ? "Choose any two characters · No personal result required"
                      : isIndonesian
                        ? "Pilih dua karakter · Tidak perlu hasil tes pribadi"
                        : "2キャラを選ぶだけ・自分の診断がなくてもOK"}
                </p>
              </div>
              <div className="mt-5 md:mt-0 md:w-[46%] md:max-w-[620px] md:shrink-0">
                <HeroStillImage />
              </div>
            </header>

            {/* 上部スロット: 結果ヒーローと同じ「2キャラ対面 + ハート」の文法。
                PC では小さな点線ボックスが余白に浮いて見えたため、一回り大きくする */}
            <div className="mx-auto flex max-w-[560px] md:max-w-[860px] items-stretch gap-3 md:gap-8">
              <Slot
                id={slotA}
                label={isKorean ? "첫 번째" : isEnglish ? "First person" : isIndonesian ? "Orang pertama" : "1人目"}
                onClear={clearA}
                locale={locale}
              />
              {/* ハートはカード (名前ラベルを除く) の縦中央に合わせる */}
              <span
                className="self-start mt-[38px] md:mt-[65px] shrink-0"
                style={{ color: NAVY }}
                aria-hidden="true"
              >
                <HeartIcon />
              </span>
              <Slot
                id={slotB}
                label={isKorean ? "두 번째" : isEnglish ? "Second person" : isIndonesian ? "Orang kedua" : "2人目"}
                onClear={clearB}
                locale={locale}
              />
            </div>

            {/* CTA: 2キャラそろうまでは薄色 (disabled)、そろったら押せる */}
            <div className="flex justify-center mt-6 md:mt-8">
              <button
                type="button"
                onClick={startAnalyzing}
                disabled={!bothFilled}
                className="rounded-full px-12 py-3 md:px-14 md:py-3.5 text-white font-black text-base md:text-lg shadow-sm transition-all disabled:cursor-not-allowed"
                style={{
                  background: NAVY,
                  opacity: bothFilled ? 1 : 0.35,
                }}
              >
                {isKorean ? "궁합 알아보기" : isEnglish ? "See compatibility" : isIndonesian ? "Lihat kecocokan" : "相性を診断する"}
              </button>
            </div>

            {/* グループ別グリッド */}
            <TypeGrid onPick={pick} selected={selected} locale={locale} />
          </>
        )}
      </div>
    </main>
    {/* PR3: 課金案内カード (トップ以外の全ページ最下部に常設)。
        /aisho は匿名(セッション無し)なので、未ログインの購入クリックは
        FullAccessCta 既定で 401→トップへ funnel (アカウント作成→課金の橋渡し)。
        相性診断の結果全体は全部入りで解放する。
        ※ カードは結果表示 (resultShown) かつ 未課金確定 (aishoGate.locked===true) のときだけ出す。
        選択モード・診断中(analyzing)・課金済み(locked===false)・読込中には出さない。 */}
    {/* 決済直後 (?paid=1) だが webhook 反映がまだでロック表示のとき、「決済処理中...」を
        出して反映を待つ (/me・/tako の PaidUnlockWatcher と同じ。反映後は paid= を外して再読込)。 */}
    {paidPending && aishoGate.locked !== false && watcherToken && (
      <PaidUnlockWatcher
        ownerToken={watcherToken}
        returnTo="aisho"
        locale={locale}
      />
    )}
    {resultShown && aishoGate.locked === true && (
      <>
        <FullAccessPromoCard
          variant="aisho"
          imageSrc={versionCharacterAssetPath(
            "/characters/scenes/unknown_love.webp",
          )}
          imageAlt={isKorean ? "궁합" : isEnglish ? "Compatibility" : isIndonesian ? "Kecocokan" : "相性"}
          // owner_token を渡す → SPでCookieが消えても本人解決でき、401→トップを回避。
          // session (aishoGate) 優先・無ければ端末保存の token。渡せたときは購入後に
          // /aisho へ直接戻れる (returnTo)。どちらも無いゲストは /purchase-complete 着地。
          ownerToken={aishoGate.ownerToken ?? storedToken ?? undefined}
          returnTo="aisho"
          locale={locale}
        />
        {/* 相性ロックの「今すぐアクセス」は、下部の3コースカードへ誘導する。 */}
        <PaywallModal
          variant="aisho"
          imageSrc={versionCharacterAssetPath(
            "/characters/scenes/unknown_love.webp",
          )}
          imageAlt={isKorean ? "궁합" : isEnglish ? "Compatibility" : isIndonesian ? "Kecocokan" : "相性"}
          ownerToken={aishoGate.ownerToken ?? storedToken ?? undefined}
          returnTo="aisho"
          locale={locale}
        />
      </>
    )}
    {/* フッターは常時表示 (選択モード・結果表示とも)。
        幅は TopFooter 内部で自己診断結果 (/me) と同じ max-w-[1080px] に統一済み。 */}
    {isKorean ? <KoTopFooter /> : isEnglish ? <EnSiteFooter /> : <TopFooter locale={isIndonesian ? "id" : "ja"} />}
    </>
  );
}

export default function AishoPage({
  locale = "ja",
}: {
  locale?: AppResultLocale;
}) {
  const localePrefix = locale === "ja" ? "" : `/${locale}`;

  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-white px-6">
          <div className="max-w-[640px] text-center">
            <p className="mb-3 text-sm font-black uppercase tracking-[0.14em] text-[#5B5BEF]">
              {aishoText(
                locale,
                "ワタシのトリセツ",
                "앨리스 진단",
                "Alice Personalities",
                "Alice Personalities",
              )}
            </p>
            <h1
              className="text-[32px] font-black leading-tight md:text-[42px]"
              style={{ color: NAVY }}
            >
              {aishoText(
                locale,
                "相性診断",
                "궁합 진단",
                "Personality Compatibility Test",
                "Tes Kecocokan",
              )}
            </h1>
            <p
              className="mt-4 text-[15px] font-bold leading-relaxed md:text-base"
              style={{ color: INACTIVE }}
            >
              {aishoText(
                locale,
                "ふたつの性格タイプを選んで、ふたりの相性を見てみよう。",
                "두 가지 성격 유형을 골라 두 사람의 궁합을 알아보세요.",
                "Compare any two of our 32 Big Five personality types and explore how their relationship works.",
                "Pilih dua tipe kepribadian untuk melihat kecocokan mereka.",
              )}
            </p>
            <nav
              aria-label={aishoText(
                locale,
                "相性診断の関連リンク",
                "궁합 진단 관련 링크",
                "Compatibility test links",
                "Tautan tes kecocokan",
              )}
              className="mt-7 flex flex-wrap justify-center gap-3"
            >
              <Link
                href={`${localePrefix}/types`}
                className="rounded-full border border-[#D6D2F7] px-5 py-3 font-black text-[#4949C9]"
              >
                {aishoText(
                  locale,
                  "32タイプを見る",
                  "32가지 성격 유형 보기",
                  "Browse 32 personality types",
                  "Lihat 32 tipe kepribadian",
                )}
              </Link>
              <Link
                href={`${localePrefix}/diagnosis`}
                prefetch={false}
                className="rounded-full bg-[#5B5BEF] px-5 py-3 font-black text-white"
              >
                {aishoText(
                  locale,
                  "無料性格診断を受ける",
                  "무료 성격 진단 시작하기",
                  "Take the free Big Five test",
                  "Ikuti tes Big Five gratis",
                )}
              </Link>
            </nav>
            <p className="mt-5 text-sm font-bold" style={{ color: INACTIVE }}>
              {aishoText(locale, "読み込み中...", "불러오는 중…", "Loading…", "Memuat…")}
            </p>
          </div>
        </main>
      }
    >
      {/* 決済着地 (?paid=1&session_id=) の Meta Purchase 計測。ページは完全静的の
          ままにするため、claim token はクライアントから API で取得する。 */}
      <MetaPurchaseFromQuery />
      <AishoInner locale={locale} />
    </Suspense>
  );
}
