"use client";

import { usePathname } from "next/navigation";
import { LOCALES, splitLocalePath } from "@/i18n/config";

// 初期 HTML の生成時とクライアント遷移時に同じ URL 判定を使う。
export function DocumentLanguage({ children, className }: {
  children: React.ReactNode;
  className: string;
}) {
  const { locale } = splitLocalePath(usePathname());
  return (
    <html lang={locale} dir={LOCALES[locale].direction} className={className} suppressHydrationWarning>
      {children}
    </html>
  );
}
