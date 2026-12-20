import { notFound } from "next/navigation";
import type { Metadata } from "next";
import EnSiteFooter from "@/components/en/EnSiteFooter";
import EnSiteHeader from "@/components/en/EnSiteHeader";
import UnmeiReading from "@/components/uranai/UnmeiReading";
import type { Chart } from "@/lib/unmei/chart-view";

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

export const metadata: Metadata = {
  title: { absolute: "Destiny Blueprint Preview | Alice Personalities" },
  robots: { index: false, follow: false },
};

export default function EnglishUnmeiReadingPreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();

  return (
    <div className="min-h-dvh bg-[#F8F8FC]">
      <EnSiteHeader />
      <UnmeiReading
        reading={PREVIEW_READING}
        chart={PREVIEW_CHART}
        essence="Companion"
        characterSlug="jellyfish"
        identity={{
          typeName: "Companion",
          catchphrase: "You notice what people need as you explore new ideas together.",
          groupLabel: "Ocean",
          groupColor: "#8EC5E8",
        }}
        locale="en"
        trackView={false}
      />
      <EnSiteFooter />
    </div>
  );
}
