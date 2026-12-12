import type { Metadata } from "next";
import AboutPageJa from "@/components/about/AboutPageJa";
import { localizedAlternates } from "@/lib/locale-seo";

export const metadata: Metadata = {
  title: "サービスについて",
  description:
    "会う人ごとに、見せる性格はちがいます。ワタシのトリセツは、あなた自身と友達の答えからいくつもの顔を集めて、真ん中にあるあなたを探す性格診断です。",
  alternates: localizedAlternates(
    "ja",
    "/about",
    "/ko/about",
    "/en/about",
    "/id/about",
  ),
  openGraph: {
    title: "サービスについて｜ワタシのトリセツ",
    description:
      "会う人ごとに、ちがう自分がいる。あなた自身と友達の答えから、真ん中にあるあなたを探す性格診断です。",
    images: [{ url: "/ogp-v5.jpg", width: 1200, height: 630 }],
  },
};

export default function AboutPage() {
  return <AboutPageJa />;
}
