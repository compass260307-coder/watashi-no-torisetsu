import type { Metadata } from "next";
import { redirect } from "next/navigation";
import EnSiteFooter from "@/components/en/EnSiteFooter";
import EnSiteHeader from "@/components/en/EnSiteHeader";
import EnUnmeiLanding from "@/components/en/EnUnmeiLanding";
import { MetaPurchaseDataLayer } from "@/components/MetaPurchaseDataLayer";
import { PreferredLocaleSync } from "@/components/result/PreferredLocaleSync";
import UnmeiChatCheckoutGate from "@/components/uranai/UnmeiChatCheckoutGate";
import UnmeiCheckoutConfirming from "@/components/uranai/UnmeiCheckoutConfirming";
import UnmeiClient from "@/components/uranai/UnmeiClient";
import UnmeiGuestPurchaseComplete from "@/components/uranai/UnmeiGuestPurchaseComplete";
import UnmeiPayPreview from "@/components/uranai/UnmeiPayPreview";
import UnmeiReading from "@/components/uranai/UnmeiReading";
import { UnmeiAttentionClear } from "@/components/uranai/UnmeiAttentionClear";
import { hasUnmeiAccess } from "@/lib/entitlements";
import { localizedAlternates } from "@/lib/locale-seo";
import {
  createMetaPurchaseClaimToken,
  verifyPaidMetaPurchaseCheckoutSession,
} from "@/lib/paid-checkout-session";
import { getSession } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabase-server";
import type { Chart } from "@/lib/unmei/chart-view";
import { computeMoonDailyArc } from "@/lib/unmei/moon-arc";
import {
  resolveUnmeiPromptInputs,
  type UnmeiIdentity,
} from "@/lib/unmei/prompt-inputs";
import { isReadingLocaleValid, isReadingReady } from "@/lib/unmei/reading";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Destiny Blueprint",
  description:
    "A personalized reading that combines your Big Five personality profile with the sky at the moment you were born.",
  alternates: localizedAlternates("en", "/unmei", "/ko/unmei", "/en/unmei", "/id/unmei"),
};

type PageProps = {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
};

type Reading = {
  locale?: string;
  hitokoto?: string;
  sections?: unknown[];
};

const PREVIEW_READING = {
  locale: "en",
  hitokoto:
    "Your kindness shows in the way you make people feel welcome.",
  sections: [
    {
      id: "haichi",
      title: "What your birth chart suggests",
      body: "In this reading, the Sun represents what you’ve come to value. One theme runs through both your birth chart and your personality profile. You often notice what someone needs before they ask.\n\nYou might see a guest looking for a familiar face and introduce them to someone who shares an interest. What feels like a small gesture to you can change the course of their evening.",
    },
    {
      id: "kokoro",
      title: "What you notice in close relationships",
      body: "You often pick up on small changes in someone’s voice. A friend may sound a little quieter than usual, and you might find a moment to check in privately.\n\nTry giving yourself the same care. After a long day of listening to others, what would help you unwind?",
    },
    {
      id: "chosen",
      title: "Choosing your next step",
      body: "Think about the last time you said yes when you wanted an evening to yourself. How much of that choice came from wanting to help, and how much came from worrying about letting someone down?\n\nThe next time someone asks a favor, give yourself a moment before answering. “Let me check and get back to you” leaves room for an honest choice.",
    },
    {
      id: "grace",
      title: "One final message",
      body: "A birth chart can prompt questions about your choices. It can’t tell you how your future will unfold.\n\nAs you plan the week ahead, save a little of the kindness you offer so freely to others for yourself.",
    },
  ],
};

const PREVIEW_CHART: Chart = {
  planets: {
    sun: { sign: "Leo", degree: 15.2 },
    moon: { sign: "Pisces", degree: 3.4 },
    mercury: { sign: "Virgo", degree: 2.8 },
    venus: { sign: "Gemini", degree: 28.5 },
    mars: { sign: "Virgo", degree: 10.1 },
    jupiter: { sign: "Virgo", degree: 25.9 },
    saturn: { sign: "Cancer", degree: 18.3 },
  },
  asc: { sign: "Scorpio", degree: 12 },
  mc: { sign: "Leo", degree: 22 },
  houses_available: true,
  datetime_utc: "1995-08-07T20:30:00.000Z",
  location: { latitude: 35.69, longitude: 139.69 },
};

async function EnglishUnmeiMetaPurchase(params: {
  [key: string]: string | string[] | undefined;
}) {
  if (params.checkout !== "success") return null;
  const checkoutSession = await verifyPaidMetaPurchaseCheckoutSession(
    params.session_id,
  );
  if (
    !checkoutSession ||
    (checkoutSession.product !== "unmei" &&
      checkoutSession.product !== "unmei_upgrade" &&
      checkoutSession.product !== "premium_bundle" &&
      checkoutSession.product !== "full_access")
  ) {
    return null;
  }
  return (
    <MetaPurchaseDataLayer
      checkoutSessionId={checkoutSession.id}
      product={checkoutSession.product}
      claimToken={createMetaPurchaseClaimToken(checkoutSession.id)}
    />
  );
}

export default async function EnglishDestinyPage({ searchParams }: PageProps) {
  const params = (await searchParams) ?? {};
  const preview =
    process.env.NODE_ENV !== "production" && typeof params.preview === "string"
      ? params.preview
      : "";

  let previewContent: React.ReactNode = null;
  if (preview === "paid" || preview === "purchased") {
    previewContent = (
      <UnmeiClient initialState="no_birth" locale="en" previewMode />
    );
  } else if (preview === "purchase") {
    previewContent = (
      <UnmeiClient
        initialState="no_birth"
        purchase={{ ownerToken: null, product: "full_access" }}
        locale="en"
        previewMode
      />
    );
  } else if (preview === "pay") {
    previewContent = <UnmeiPayPreview locale="en" />;
  } else if (preview === "checkout-success") {
    previewContent = <UnmeiCheckoutConfirming locale="en" preview />;
  } else if (preview === "pending") {
    previewContent = <UnmeiClient initialState="pending" locale="en" />;
  } else if (preview === "ready") {
    previewContent = (
      <UnmeiReading
        reading={PREVIEW_READING}
        chart={PREVIEW_CHART}
        essence="Companion"
        characterSlug="jellyfish"
        identity={{
          typeName: "Companion",
          catchphrase:
            "You notice what people need as you explore new ideas together.",
          groupLabel: "Ocean",
          groupColor: "#8EC5E8",
        }}
        locale="en"
        trackView={false}
      />
    );
  } else if (preview === "teaser" || preview === "teaser_full") {
    previewContent = (
      <EnUnmeiLanding
        ownerToken={null}
        hasFull={false}
        trackView={false}
        previewMode
      />
    );
  } else if (preview === "chat") {
    previewContent = (
      <UnmeiChatCheckoutGate
        purchase={{ ownerToken: null, product: "full_access" }}
        locale="en"
        previewMode
      >
        <EnUnmeiLanding
          ownerToken={null}
          hasFull={false}
          trackView={false}
          launchChat
          previewMode
        />
      </UnmeiChatCheckoutGate>
    );
  }

  if (previewContent) {
    return (
      <div className="min-h-dvh bg-[#F8F8FC]">
        <UnmeiAttentionClear />
        <div className="unmei-site-header">
          <EnSiteHeader />
        </div>
        {previewContent}
        <div className="unmei-site-footer">
          <EnSiteFooter />
        </div>
      </div>
    );
  }

  const [metaPurchase, session] = await Promise.all([
    EnglishUnmeiMetaPurchase(params),
    getSession(),
  ]);
  const userId = session?.id ?? null;
  const purchased = userId ? await hasUnmeiAccess(userId) : false;
  const checkout = Array.isArray(params.checkout)
    ? params.checkout[0]
    : params.checkout;

  let content: React.ReactNode;
  if (checkout === "success") {
    content = userId ? (
      <UnmeiCheckoutConfirming locale="en" />
    ) : (
      <UnmeiGuestPurchaseComplete locale="en" />
    );
  } else if (!purchased) {
    const returnPath = session?.owner_token
      ? `/en/me/${encodeURIComponent(session.owner_token)}`
      : "/en";
    redirect(`${returnPath}#unlock-unmei`);
  } else {
    const [{ data: profile }, { data: readingRow }] = await Promise.all([
      supabaseAdmin
        .from("birth_profiles")
        .select("user_id, birth_date, time_unknown")
        .eq("user_id", userId!)
        .maybeSingle(),
      supabaseAdmin
        .from("natal_readings")
        .select("reading, model, generated_at")
        .eq("user_id", userId!)
        .maybeSingle(),
    ]);
    const reading = (readingRow?.reading ?? null) as Reading | null;

    if (!profile) {
      content = (
        <UnmeiClient
          initialState="no_birth"
          locale="en"
          ownerToken={session?.owner_token ?? null}
        />
      );
    } else {
      const ready =
        isReadingReady(readingRow) &&
        reading?.locale === "en" &&
        Array.isArray(reading.sections) &&
        isReadingLocaleValid(reading, "en");

      if (!ready) {
        content = (
          <UnmeiClient
            initialState="pending"
            locale="en"
            ownerToken={session?.owner_token ?? null}
          />
        );
      } else {
        const [{ data: natal }, promptInputs] = await Promise.all([
          supabaseAdmin
            .from("natal_charts")
            .select("chart")
            .eq("user_id", userId!)
            .maybeSingle(),
          resolveUnmeiPromptInputs(supabaseAdmin, userId!, "en"),
        ]);
        const chart = (natal?.chart ?? null) as Chart | null;
        const timeUnknown = profile.time_unknown === true;
        const moonArc =
          chart && timeUnknown
            ? computeMoonDailyArc(chart, profile.birth_date as string | null)
            : null;
        const identity: UnmeiIdentity | null = promptInputs.identity;

        content = (
          <UnmeiReading
            reading={readingRow!.reading}
            chart={chart}
            timeUnknown={timeUnknown}
            moonArc={moonArc}
            essence={promptInputs.essence}
            characterSlug={promptInputs.animalSlug}
            identity={identity}
            locale="en"
          />
        );
      }
    }
  }

  return (
    <>
      {metaPurchase}
      <div className="min-h-dvh bg-[#F8F8FC]">
        <UnmeiAttentionClear />
        <div className="unmei-site-header">
          <EnSiteHeader />
        </div>
        {session?.owner_token ? (
          <PreferredLocaleSync
            ownerToken={session.owner_token}
            locale="en"
          />
        ) : null}
        {content}
        <div className="unmei-site-footer">
          <EnSiteFooter />
        </div>
      </div>
    </>
  );
}
