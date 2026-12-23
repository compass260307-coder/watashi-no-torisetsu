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
