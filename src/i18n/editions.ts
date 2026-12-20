import type { ReactNode } from "react";
import type { ArticleCard } from "@/components/articles/ArticleGrid";
import type { Locale, ServiceLocale } from "./config";

// 既存4言語の固定URL・個別のメタデータは維持。追加言語は公開できる画面だけを登録する。
// ナビゲーションと遷移先は各市場で利用可能な機能に合わせ、別市場の決済に誘導しない。
export type Edition = {
  header: ReactNode;
  footer: ReactNode;
  home: { title: string; description: string; diagnosisPath: `/${string}` };
  articles?: { items: readonly ArticleCard[]; categories: readonly string[] };
};

const additional: Record<Exclude<Locale, ServiceLocale>, Edition> = {};
export const editions: Partial<Record<Locale, Edition>> = additional;
