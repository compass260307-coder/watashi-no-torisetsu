import feltDesktop from "../../public/characters/top-felt-ja-desktop.webp";
import feltMobile from "../../public/characters/top-felt-ja.webp";
import desktopBackground from "../../public/characters/keyvisual.webp";
import mobileBackground from "../../public/characters/keyvisual-mobile.webp";

// Static imports produce content-hashed URLs with Next.js's immutable cache
// headers. Replacing an image changes its URL without a manual version bump.
// Share these URLs between preload and CSS so each viewport downloads one image.
export const TOP_HERO_BACKGROUNDS = {
  desktop: desktopBackground.src,
  mobile: mobileBackground.src,
};

export const FELT_HERO_BACKGROUNDS = {
  desktop: feltDesktop.src,
  mobile: feltMobile.src,
};

// 日本語版は初回の出し分け後、該当する画像だけを先読みする。
export const TOP_DESIGN_PRELOAD = `
if (location.pathname === "/") {
  (function () {
    var backgrounds = document.documentElement.dataset.topDesign === "b"
      ? ${JSON.stringify(FELT_HERO_BACKGROUNDS)}
      : ${JSON.stringify(TOP_HERO_BACKGROUNDS)};
    var link = document.createElement("link");
    link.rel = "preload";
    link.as = "image";
    link.href = matchMedia("(min-width: 640px)").matches ? backgrounds.desktop : backgrounds.mobile;
    document.head.appendChild(link);
  })();
}
`;
