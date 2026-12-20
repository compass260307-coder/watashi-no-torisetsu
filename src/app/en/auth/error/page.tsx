import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { LoginParams } from "@/lib/login-recovery";

export const metadata: Metadata = {
  title: "Sign-in error",
  robots: { index: false, follow: false },
};

export default async function AuthErrorPage({ searchParams }: { searchParams: Promise<LoginParams> }) {
  const params = await searchParams;
  const reason = typeof params.reason === "string" ? params.reason : "failed";
  redirect("/en/login?login_error=" + encodeURIComponent(reason));
}
