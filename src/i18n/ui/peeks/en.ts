import type { UnlockPeek } from "@/components/result/PaywallPeek";
const EN_PEEK_EBOOK: UnlockPeek = {
  img: "/paywall-peek/en-actual-ebook-page.webp",
  alt: "A sample page from your personality report",
  width: 840,
  height: 1189,
  points: [
    "A personal report of 16 pages or more about your personality type",
    "See how your traits might play out in everyday life",
    "Receive your personal PDF immediately after purchase",
  ],
  pages: [
    {
      img: "/paywall-peek/en-actual-ebook-page.webp",
      alt: "A page from your personality report",
      width: 840,
      height: 1189,
    },
    {
      img: "/paywall-peek/en-actual-ebook-cover.webp",
      alt: "The cover of your personality report",
      width: 840,
      height: 1189,
    },
  ],
};
const EN_PEEK_FRIENDS: UnlockPeek = {
  img: "/paywall-peek/en-actual-friends-summary.webp",
  alt: "A sample page from your friends’ perspectives report",
  width: 840,
  height: 1189,
  points: [
    "Read how each friend sees you",
    "Unlock every individual friend result",
    "Compare the different sides of you that friends notice",
  ],
  pages: [
    {
      img: "/paywall-peek/en-actual-friends-summary.webp",
      alt: "A page from your friends’ perspectives report",
      width: 840,
      height: 1189,
    },
    {
      img: "/paywall-peek/en-actual-friends-cover.webp",
      alt: "The cover of your friends’ perspectives report",
      width: 840,
      height: 1189,
    },
  ],
};
const EN_PEEK_ALICE: UnlockPeek = {
  img: "/paywall-peek/en-actual-alice-chat-1.webp",
  alt: "A conversation with Alice, your AI astrologer",
  width: 780,
  height: 1530,
  points: [
    "Alice responds with your personality type in mind",
    "Talk through love, relationships, work, and life choices",
    "Find words for feelings that are hard to explain",
    "Start talking with Alice as soon as the Complete Edition is unlocked",
  ],
  pages: [
    {
      img: "/paywall-peek/en-actual-alice-chat-1.webp",
      alt: "Starting a conversation with Alice",
      width: 780,
      height: 1530,
    },
    {
      img: "/paywall-peek/en-actual-alice-chat-2.webp",
      alt: "Asking Alice about a new role at work",
      width: 780,
      height: 1530,
    },
    {
      img: "/paywall-peek/en-actual-alice-chat-3.webp",
      alt: "Following up about leading a team",
      width: 780,
      height: 1530,
    },
  ],
};
const EN_PEEK_AISHO: UnlockPeek = {
  img: "/paywall-peek/en-actual-aisho-summary.webp",
  alt: "A sample compatibility result",
  width: 780,
  height: 1256,
  points: [
    "See your compatibility grade and score",
    "Compare empathy, emotions, values, daily rhythm, and social balance",
    "See what comes easily and where misunderstandings might arise",
    "Explore specific situations in love, friendship, and work, including how you might handle disagreements",
  ],
  pages: [
    {
      img: "/paywall-peek/en-actual-aisho-balance.webp",
      alt: "The five compatibility dimensions",
      width: 780,
      height: 1200,
    },
    {
      img: "/paywall-peek/en-actual-aisho-summary.webp",
      alt: "A compatibility grade and summary",
      width: 780,
      height: 1256,
    },
  ],
};
const EN_PEEK_UNMEI: UnlockPeek = {
  img: "/paywall-peek/en-actual-unmei-reading.webp",
  alt: "A sample Destiny Blueprint reading",
  width: 780,
  height: 880,
  points: [
    "Create your birth chart from your date, time, and place of birth",
    "Combine your personality result and birth chart in a four-chapter AI reading",
    "Explore how you relate to people and the turning points ahead",
    "Return to your completed Destiny Blueprint whenever you like",
  ],
  pages: [
    {
      img: "/paywall-peek/en-actual-unmei-chart.webp",
      alt: "Your birth-chart wheel",
      width: 780,
      height: 838,
    },
    {
      img: "/paywall-peek/en-actual-unmei-reading.webp",
      alt: "Your personal Destiny Blueprint reading",
      width: 780,
      height: 880,
    },
    {
      img: "/paywall-peek/en-actual-unmei-turning.webp",
      alt: "A reading about setting boundaries",
      width: 780,
      height: 880,
    },
  ],
};
const EN_PEEK_ALICE_FORTUNE: UnlockPeek = {
  img: "/paywall-peek/en-actual-tarot-result.webp",
  alt: "A sample three-card tarot reading",
  width: 780,
  height: 1274,
  points: [
    "Create your personal birth-chart wheel",
    "Receive a four-chapter reading combining personality and astrology",
    "Try three tarot readings — one card, three cards, and yes or no",
    "Return to your Destiny Blueprint and tarot whenever you like",
  ],
  pages: [
    ...(EN_PEEK_UNMEI.pages?.slice(0, 2) ?? []),
    {
      img: "/paywall-peek/en-actual-tarot-result.webp",
      alt: "Alice interpreting a three-card tarot reading",
      width: 780,
      height: 1274,
    },
  ],
};
export const peeks = {
  ebook: EN_PEEK_EBOOK,
  friends: EN_PEEK_FRIENDS,
  alice: EN_PEEK_ALICE,
  aisho: EN_PEEK_AISHO,
  unmei: EN_PEEK_UNMEI,
  alice_fortune: EN_PEEK_ALICE_FORTUNE
};
