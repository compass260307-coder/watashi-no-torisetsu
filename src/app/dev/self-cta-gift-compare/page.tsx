import { notFound } from "next/navigation";
import { SelfCtaGiftCompareClient } from "./SelfCtaGiftCompareClient";

// ローカル専用: 自己診断結果ページの鍵のカードと上部バーを、今の見せ方（鍵）とプレゼント型で横に並べて見比べる（2026-12-01）。
export default function SelfCtaGiftComparePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <SelfCtaGiftCompareClient />;
}
