// 日本語の診断ページ冒頭のA/B (docs/DIAGNOSIS_HERO_TEST.md)。
//   a: 2026-11-24 までの冒頭 (見出し + 大きな絵)
//   b: 今の冒頭 (見出し + 3つの手順)
// ビルド時に NEXT_PUBLIC_DIAGNOSIS_HERO_TEST=off なら b 固定、試験の記録なし。
export const DIAGNOSIS_HERO_TEST = "ja_diagnosis_hero_v1_20261225";
export const DIAGNOSIS_HERO_A_SUBTITLE = "ビッグファイブ理論で分かる32タイプ";

export type DiagnosisHeroGroup = "a" | "b";

declare global {
  interface Window {
    initDiagnosisHero?: () => void;
  }
}

// 静的HTMLの配信を保ったまま、最初の描画より前に群を決める。
// 保存領域を使えない場合は b を表示し、比較から除外する (群を記録しない)。
export const DIAGNOSIS_HERO_INIT = process.env.NEXT_PUBLIC_DIAGNOSIS_HERO_TEST === "off" ? "" : `
window.initDiagnosisHero = function () {
  var root = document.documentElement;
  if (root.dataset.diagnosisHero) return;
  try {
    ${process.env.NODE_ENV === "development" ? `
      var preview = new URLSearchParams(location.search).get("diagnosisHero");
      if (preview === "a" || preview === "b") {
        root.dataset.diagnosisHero = preview;
        root.dataset.diagnosisHeroPreview = "1";
        return;
      }
    ` : ""}
    var key = "${DIAGNOSIS_HERO_TEST}";
    var group = localStorage.getItem(key);
    if (group !== "a" && group !== "b") {
      group = Math.random() < 0.5 ? "a" : "b";
      localStorage.setItem(key, group);
    }
    root.dataset.diagnosisHero = group;
  } catch {}
};
if (/^\\/diagnosis\\/?$/.test(location.pathname)) window.initDiagnosisHero();
`;

/** 表示する群。サイト内の移動で来たときは、ここで初めて群が決まる。 */
export function readDiagnosisHeroGroup(): DiagnosisHeroGroup {
  window.initDiagnosisHero?.();
  return document.documentElement.dataset.diagnosisHero === "a" ? "a" : "b";
}

/** diagnosis_started に足す項目。群が決まらなかった訪問と確認用の表示では空。 */
export function diagnosisHeroMetadata(): Record<string, string> {
  window.initDiagnosisHero?.();
  const { diagnosisHero, diagnosisHeroPreview } = document.documentElement.dataset;
  if (diagnosisHeroPreview || (diagnosisHero !== "a" && diagnosisHero !== "b")) return {};
  return { hero_test: DIAGNOSIS_HERO_TEST, hero_group: diagnosisHero };
}
