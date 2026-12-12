import type { Metadata } from "next";
import AboutMethodPageJa from "@/components/about/AboutMethodPageJa";

// 日本語だけのページ (ko / en / id には対応ページがない)。
export const metadata: Metadata = {
  title: "診断の作り方",
  description:
    "ワタシのトリセツの質問の作り方と点数の出し方、32タイプの決まり方、土台にしている Big Five の研究と出典、この診断で分からないことをまとめています。",
  alternates: { canonical: "/about/method" },
  openGraph: {
    title: "診断の作り方｜ワタシのトリセツ",
    description:
      "質問の作り方と点数の出し方、土台にしている研究、この診断で分からないことをまとめています。",
    images: [{ url: "/ogp-v5.jpg", width: 1200, height: 630 }],
  },
};

export default function AboutMethodPage() {
  return <AboutMethodPageJa />;
}
