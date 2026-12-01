import { notFound } from "next/navigation";
import { CopyCompareClient } from "./CopyCompareClient";

// ローカル専用: 値札の画面の文言（読める量・マイクロコピー・信頼の1行）を、横に並べて見比べる（2026-12-01）。
export default function FullAccessTreasureCopyComparePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <CopyCompareClient />;
}
