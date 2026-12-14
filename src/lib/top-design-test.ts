// ビルド時に NEXT_PUBLIC_TOP_DESIGN_TEST=off なら従来版固定、試験の記録なし。
export const TOP_DESIGN_TEST = "ja_top_design_v1_20261215";

// 静的HTMLの配信を保ったまま、最初の描画より前に表示を決める。
// JavaScriptや保存領域を使えない場合は従来版を表示し、比較から除外する。
export const TOP_DESIGN_INIT = process.env.NEXT_PUBLIC_TOP_DESIGN_TEST === "off" ? "" : `
window.initTopDesign = function () {
  var root = document.documentElement;
  if (root.dataset.topDesign) return;
  try {
    ${process.env.NODE_ENV === "development" ? `
      var preview = new URLSearchParams(location.search).get("topDesign");
      if (preview === "a" || preview === "b") {
        root.dataset.topDesign = preview;
        root.dataset.topDesignPreview = "1";
        return;
      }
    ` : ""}
    var key = "${TOP_DESIGN_TEST}";
    var group = localStorage.getItem(key);
    if (group !== "a" && group !== "b") {
      group = Math.random() < 0.5 ? "a" : "b";
      localStorage.setItem(key, group);
    }
    root.dataset.topDesign = group;
  } catch {}
};
if (location.pathname === "/") window.initTopDesign();
`;
