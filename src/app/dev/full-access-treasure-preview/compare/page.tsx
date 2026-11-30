import { notFound } from "next/navigation";
import { CompareClient } from "./CompareClient";

// ローカル専用: 値札の画面の購入ボタンの文言を、横に並べて見比べる。
export default function FullAccessTreasureComparePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <CompareClient />;
}
