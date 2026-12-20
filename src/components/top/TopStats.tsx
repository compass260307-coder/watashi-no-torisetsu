// feat/top-page: 実績バー (16Personalities 風)。ヒーロー画像の下・白背景に、
// 色つきの大きい数字 + グレーの説明を、端から端まで均等な 4 分割で表示する。
// ⚠️ 数字はすべて仮値。後で Supabase の実数に差し替える
//   (本日の診断回数 / 累計診断した人 / 友達評価人数 / 正確性の評価)。

import { pageCopy } from "@/i18n/catalog";
import { LOCALES, type Locale } from "@/i18n/config";

const FONT_STACK =
  "var(--font-noto-sans), 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', Meiryo, sans-serif";

export default function TopStats({
  diagnosedCount,
  locale = "ja",
}: {
  diagnosedCount: number;
  locale?: Locale;
}) {
  const copy = pageCopy[locale];
  const isKorean = locale === "ko";
  const japanese = locale === "ja";
  const total = (diagnosedCount / (japanese || isKorean ? 10000 : 1000000)).toLocaleString(LOCALES[locale].tag);
  const stats = [
    { num: japanese ? "5万+" : isKorean ? "5만+" : "50K+", label: copy.today, color: "#5B5BEF" },
    { num: total + (japanese ? "万+" : isKorean ? "만+" : "M+"), label: copy.tested, color: "#E86AA6" },
    { num: japanese ? "2万+" : isKorean ? "2만+" : "20K+", label: copy.friends, color: "#3FAE8C" },
    { num: "89%", label: copy.accuracy, color: "#E0A544" },
  ];

  return (
    <section
      className="w-full bg-white px-8 py-16 md:py-20"
      style={{ fontFamily: isKorean ? undefined : FONT_STACK }}
    >
      {/* SEO/a11y: セクション見出し (視覚上は非表示、アウトライン構造のみ提供) */}
      <h2 className="sr-only">
        {copy.statsTitle}
      </h2>
      {/* 端から端まで均等な 4 分割 (SP は 2×2)。max-width は付けず全幅で振り分ける。 */}
      <div className="mx-auto grid max-w-[1680px] grid-cols-2 gap-x-6 gap-y-12 md:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="text-center">
            <div
              className="font-bold"
              style={{
                color: s.color,
                fontSize: "clamp(40px, 4.2vw, 68px)",
                lineHeight: 1.1,
                letterSpacing: "-0.01em",
              }}
            >
              {s.num}
            </div>
            <div className="mt-3 flex min-h-[44px] items-start justify-center text-[17px] leading-snug text-[#8A8AA3]">
              {s.label}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
