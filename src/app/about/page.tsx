import type { Metadata } from "next";
import AboutPageJa from "@/components/about/AboutPageJa";
import { localizedAlternates } from "@/lib/locale-seo";

export const metadata: Metadata = {
  title: "サービスについて",
  description: "ワタシのトリセツは、自分の答えと友達の答えを並べて読む性格診断です。質問の数や点数の出し方、土台にしている Big Five の研究、分からないこと、運営についてまとめています。",
  alternates: localizedAlternates(
    "ja",
    "/about",
    "/ko/about",
    "/en/about",
    "/id/about",
  ),
  openGraph: {
    title: "サービスについて｜ワタシのトリセツ",
    description: "自分の答えと友達の答えを並べて読む性格診断。点数の出し方と、土台にしている研究をまとめています。",
    images: [{ url: "/ogp-v5.jpg", width: 1200, height: 630 }],
  },
};

export default function AboutPage() {
  return <AboutPageJa />;
}
