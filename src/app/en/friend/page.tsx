import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "How friends see me",
  robots: { index: false, follow: false },
};

export default function EnglishFriendEntryPage() {
  redirect("/en/tako");
}
