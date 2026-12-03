import { isTarotTheme } from "@/components/tarot/tarot-themes";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import TarotDrawExperience from "@/components/tarot/TarotDrawExperience";
import {
  isTarotMode,
  TAROT_MODE_IDS,
  TAROT_MODES,
} from "@/components/tarot/tarot-data";
import { requireTarotAccess } from "@/lib/tarot/access";
import { localizedAlternates } from "@/lib/locale-seo";
import { getSession } from "@/lib/session";
import { hasFullAccess, hasPremiumBundleAccess } from "@/lib/entitlements";
import { loadResultUpgradeForUser } from "@/lib/result-upgrade-server";
import type { UnmeiUpgradeOffer } from "@/components/uranai/UnmeiUpgradeInvite";
import { resultUpgradeRevealArm } from "@/lib/result-upgrade-reveal-test";

// 完全版を買っていて、結果アップグレードをまだ買っていない人にだけ、占い結果のあとに
// Alice の誘い (結果をアップグレード) を出す。条件は運命の設計図 (/unmei) と同じ (2026-12-03)。
async function loadUpgradeOffer(): Promise<UnmeiUpgradeOffer | undefined> {
  const session = await getSession();
  if (!session?.id || !session.owner_token) return undefined;
  const [fullAccess, premiumPaid] = await Promise.all([
    hasFullAccess(session.id),
    hasPremiumBundleAccess(session.id),
  ]);
  if (!fullAccess || premiumPaid) return undefined;
  const upgrade = await loadResultUpgradeForUser(session.id);
  return {
    ownerToken: session.owner_token,
    existingAnswers: upgrade?.answers ?? [],
    initialState: upgrade?.state,
    revealStyle: resultUpgradeRevealArm(session.id),
  };
}

type PageProps = {
  searchParams?: Promise<{ theme?: string | string[] }>;
  params: Promise<{ mode: string }>;
};

export function generateStaticParams() {
  return TAROT_MODE_IDS.map((mode) => ({ mode }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { mode } = await params;
  if (!isTarotMode(mode)) return {};
  return {
    title: `${TAROT_MODES[mode].title}｜Aliceのタロット占い`,
    description: TAROT_MODES[mode].lead,
    alternates: localizedAlternates(
      "ja",
      `/tarot/${mode}`,
      `/ko/tarot/${mode}`,
      `/en/tarot/${mode}`,
      `/id/tarot/${mode}`,
    ),
  };
}

export default async function TarotModePage({ params, searchParams }: PageProps) {
  const { mode } = await params;
  if (!isTarotMode(mode)) notFound();
  await requireTarotAccess("ja");

  const [theme, upgradeOffer] = await Promise.all([
    searchParams?.then((query) => query.theme),
    loadUpgradeOffer(),
  ]);
  return (
    <TarotDrawExperience
      mode={mode}
      theme={mode === "three" && isTarotTheme(theme) ? theme : undefined}
      upgradeOffer={upgradeOffer}
    />
  );
}
