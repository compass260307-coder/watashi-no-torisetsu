import type { Metadata } from "next";
import FriendDiagnosisPage from "@/components/friend/FriendDiagnosisPage";

const TITLE = "Describe a friend | Alice Personalities";
const DESCRIPTION =
  "Answer 30 quick questions about how you see your friend.";

type Props = { params: Promise<{ inviteCode: string }> };

const metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    locale: "en_US",
    siteName: "Alice Personalities",
    images: ["/characters/keyvisual.webp"],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/characters/keyvisual.webp"],
  },
  robots: { index: false, follow: false },
} satisfies Metadata;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { inviteCode } = await params;
  return {
    ...metadata,
    openGraph: {
      ...metadata.openGraph,
      url: `/en/friend/${encodeURIComponent(inviteCode)}`,
    },
  };
}

export default function EnglishFriendInvitePage({ params }: Props) {
  return <FriendDiagnosisPage params={params} locale="en" />;
}
