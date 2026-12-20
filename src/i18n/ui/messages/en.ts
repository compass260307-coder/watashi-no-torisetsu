import type { UnlockPeek } from "@/components/result/PaywallPeek";
import { EN_FULL_ACCESS_LIST_PRICE_USD_CENTS, EN_FULL_ACCESS_PRICE_USD_CENTS } from "@/lib/access-products";
import { peeks as basePeeks, peeks } from "../peeks/en";
import type { FooterContent, HeaderContent, PlanDefinition, UiCopy, UnlockItem } from "../types";
import labels from "./en-labels";
const { ebook: EN_PEEK_EBOOK, friends: EN_PEEK_FRIENDS, alice: EN_PEEK_ALICE, aisho: EN_PEEK_AISHO, unmei: EN_PEEK_UNMEI, alice_fortune: EN_PEEK_ALICE_FORTUNE } = peeks;
const header: HeaderContent = {
  siteName: "Alice Personalities",
  homeHref: "/en",
  nav: [
    {
      label: "Personality test", href: "/en/diagnosis"
    },
    {
      label: "Friend test", href: "/en/tako", tako: true
    },
    {
      label: "Personality types", href: "/en/types"
    },
    {
      label: "Compatibility", href: "/en/aisho"
    },
    {
      label: "Alice", href: "/en/hoshiyomi", course: "astrologer"
    },
    {
      label: "Tarot", href: "/en/tarot", course: "tarot"
    },
    {
      label: "Sign in", href: "/en/login", login: true
    },
  ],
  preparing: " (Coming soon)",
  currentLangLabel: "English",
  languageOptions: [
    {
      locale: "ja", localLabel: "Japanese", nativeLabel: "日本語"
    },
    {
      locale: "ko", localLabel: "Korean", nativeLabel: "한국어"
    },
    {
      locale: "id", localLabel: "Indonesian", nativeLabel: "Bahasa Indonesia"
    },
  ],
  languageModalTitle: "Language",
  ariaLangSwitch: "Change language",
  ariaLangMenuClose: "Close language menu",
  accessibility: {
    title: "Accessibility styles",
    lead: "Adjust text contrast and motion to suit you. Your choices are saved on this device.",
    ariaOpen: "Open accessibility settings",
    ariaClose: "Close accessibility settings",
    options: {
      contrast: {
        title: "Increase contrast", desc: "Makes light text darker and easier to read"
      },
      motion: {
        title: "Reduce motion", desc: "Reduces animation and movement on screen"
      },
      focus: {
        title: "Show focus", desc: "Highlights the current item as you navigate with the keyboard"
      },
    },
  },
  menuTitle: "Menu",
  ariaMenuOpen: "Open menu",
  ariaMenuClose: "Close menu",
  reset: {
    label: "Reset local data",
    confirm: "Your test results and invitation links will be removed from this device. This cannot be undone.",
    run: "Reset",
    cancel: "Cancel",
  },
  logout: {
    label: "Sign out",
    title: "Sign out?",
    lead: "You’ll be signed out on this device. Sign in again with the same email address to access your results and purchases.",
    run: "Sign out",
    cancel: "Cancel",
    failed: "We couldn’t sign you out. Please try again in a moment.",
    ariaClose: "Close",
  },
};
const footer: FooterContent = {
  columns: [
    {
      title: "Tests",
      links: [
        {
          label: "Personality test", href: "/en/diagnosis"
        },
        {
          label: "Friend test", href: "/en/tako", tako: true
        },
        {
          label: "Personality types", href: "/en/types"
        },
        {
          label: "Compatibility", href: "/en/aisho"
        },
        {
          label: "Alice", href: "/en/hoshiyomi", course: "astrologer"
        },
        {
          label: "Destiny Blueprint", href: "/en/unmei", course: "unmei"
        },
        {
          label: "Alice Tarot", href: "/en/tarot", course: "tarot"
        },
      ],
    },
    {
      title: "Services",
      links: [
        {
          label: "About this service", href: "/en/about"
        },
        {
          label: "Articles",
          href: "/en/articles",
          children: [
            {
              label: "What is the OCEAN model?", href: "/en/articles/ocean-shindan"
            },
            {
              label: "How to ask for feedback", href: "/en/articles/tako-bunseki"
            },
            {
              label: "Your personality guide", href: "/en/articles/torisetsu-tsukurikata"
            },
            {
              label: "OCEAN vs. 16 types", href: "/en/articles/sixteen-types-vs-ocean"
            },
          ],
        },
        {
          label: "Company",
          href: "https://sora-team.com",
          external: true,
          newTab: true,
        },
      ],
    },
    {
      title: "Support",
      links: [
        {
          label: "Contact us",
          href: "mailto:support@watashi-torisetsu.com",
          external: true,
        },
      ],
    },
  ],
  legalLinks: [
    {
      label: "Terms", href: "/en/terms"
    },
    {
      label: "Privacy Policy", href: "/en/privacy"
    },
    {
      label: "Sales & Refund Policy", href: "/en/legal/commerce"
    },
  ],
  legalAriaLabel: "Legal information",
  copyright: "Alice Personalities",
  disclaimer: "Alice Personalities offers a free Big Five personality test and feedback from friends. The results are for self-reflection. They don’t provide a medical or psychological diagnosis.",
  preparing: " (Coming soon)",
  takoBaseHref: "/en/tako",
};
const EN_SELF_UNLOCKS: UnlockItem[] = [
  {
    title: "Unlock all 9 remaining sections",
    desc: "Explore how you approach love and work, how others might see you, and how you might react in everyday situations.",
  },
  {
    title: "A personal PDF report of 16 pages or more",
    desc: "Read about your personality type and the traits that shape it. Save your report, print it, or come back to it whenever you like.",
    peek: EN_PEEK_EBOOK,
  },
  {
    title: "Chat with Alice, your personal astrologer",
    desc: "Alice draws on your personality profile and birth chart to help you think through questions about love, work, and relationships.",
    peek: EN_PEEK_ALICE,
  },
  {
    title: "Unlock every Alice reading",
    desc: "Get your Destiny Blueprint and three tarot readings — one card, three cards, and yes or no.",
    peek: EN_PEEK_ALICE_FORTUNE,
  },
  {
    title: "Unlock the complete compatibility reading",
    desc: "See how two types might get along as partners, friends, and coworkers, and where misunderstandings might arise.",
    peek: EN_PEEK_AISHO,
  },
  {
    title: "Unlock results from your second friend onward",
    desc: "See which type each friend sees in you, how their view compares with yours, and what those differences might mean for your relationship.",
  },
  {
    title: "Update your friends’ perspectives report anytime",
    desc: "Download one PDF with all your friends’ perspectives and update it whenever another friend responds.",
    peek: EN_PEEK_FRIENDS,
  },
];
const EN_TAKO_UNLOCKS: UnlockItem[] = [
  EN_SELF_UNLOCKS[5],
  EN_SELF_UNLOCKS[6],
  EN_SELF_UNLOCKS[2],
  EN_SELF_UNLOCKS[3],
  EN_SELF_UNLOCKS[4],
  EN_SELF_UNLOCKS[0],
  EN_SELF_UNLOCKS[1],
];
const EN_UNMEI: UnlockItem = {
  title: "Your personal Destiny Blueprint",
  desc: "Get a four-chapter AI reading based on your personality profile and birth chart, plus three tarot readings — one card, three cards, and yes or no.",
  peek: EN_PEEK_UNMEI,
};
const EN_FULL_ACCESS_ITEMS = [
  "Unlock all 9 remaining sections of your personality report",
  "A personal PDF report of 16 pages or more",
  "Unlock results from your second friend onward",
  "Update your PDF as more friends respond",
  "Unlock the complete compatibility reading",
  "Your personal Destiny Blueprint",
  "30 replies from your personal astrologer, Alice",
  "Unlock all three Alice tarot readings",
] as const;
const EN_PLANS: readonly PlanDefinition[] = [
  {
    product: "full_access",
    eyebrow: "Personality, friends, and Alice",
    title: "Complete Edition",
    basePrice: EN_FULL_ACCESS_PRICE_USD_CENTS,
    iconSrc: "/pricing/full-access-connection-felt-transparent.png",
    accent: "#5B5BEF",
    soft: "#EEEEFF",
    inheritedItemCount: 0,
    items: EN_FULL_ACCESS_ITEMS,
  },
] as const;
function peekForItem(item: string): UnlockPeek | undefined {
  if (item.includes("Alice"))
    return peeks.alice;
  if (item.includes("compatibility"))
    return peeks.aisho;
  if (item.includes("Destiny Blueprint"))
    return peeks.unmei;
  if (item.includes("ebook"))
    return peeks.ebook;
  if (item.includes("friend"))
    return peeks.friends;
  return undefined;
}
const copy: UiCopy = {
  koreanLegal: {
    "before": "", "terms": "", "privacy": "", "commerce": "", "after": ""
  }, nav: {
    "me": "My result", "friend": "Friends", "astrologer": "Alice", "unmei": "Destiny", "tarot": "Tarot"
  }, loading: ["Loading…", "Close", "We couldn’t load this page. If you reload it, you may lose unsaved answers.", "Reload page"], lock: {
    friend: {
      ariaLabel: "Friend test locked",
      heading: "The friend test is still locked",
      bodyLine1: "Complete your personality test",
      bodyLine2: "to invite friends to describe you.",
    },
    astrologer: {
      ariaLabel: "Alice locked",
      heading: "Alice is still locked",
      bodyLine1: "Complete your personality test",
      bodyLine2: "to unlock the Complete Edition.",
    },
    unmei: {
      ariaLabel: "Destiny Blueprint locked",
      heading: "Destiny Blueprint is still locked",
      bodyLine1: "Complete your personality test",
      bodyLine2: "to unlock the Complete Edition.",
    },
    tarot: {
      ariaLabel: "Tarot locked",
      heading: "Tarot is still locked",
      bodyLine1: "Complete your personality test",
      bodyLine2: "to unlock your tarot readings.",
    },
  }, labels, header, footer, peeks, basePeeks,
  promo: {
    heading: ["Your story isn’t", "finished yet"], studentHeading: ["Your story isn’t", "finished yet"], studentCta: "Unlock the Complete Edition →", price: {
      list: `$${(EN_FULL_ACCESS_LIST_PRICE_USD_CENTS / 100).toFixed(2)}`,
      sale: `$${(EN_FULL_ACCESS_PRICE_USD_CENTS / 100).toFixed(2)}`,
      offPercent: Math.round((1 -
        EN_FULL_ACCESS_PRICE_USD_CENTS /
        EN_FULL_ACCESS_LIST_PRICE_USD_CENTS) *
        100),
    }, selfReportPrice: `$${(EN_FULL_ACCESS_PRICE_USD_CENTS / 100).toFixed(2)}`, self: EN_SELF_UNLOCKS, tako: EN_TAKO_UNLOCKS, studentSelf: EN_SELF_UNLOCKS, studentTako: EN_TAKO_UNLOCKS, alice: EN_SELF_UNLOCKS[2], fortune: EN_SELF_UNLOCKS[3], unmei: EN_UNMEI
  },
  carousel: {
    peekForItem, ctaLabel: (product) => { return product === "full_access" ? "Unlock all results →" : "Unlock now →"; }, plans: EN_PLANS, premiumFeatures: [
      {
        title: "A four-chapter AI reading",
        desc: "Explore how your experiences have shaped you and what might come next.",
      },
      {
        title: "30 replies from your personal astrologer",
        desc: "Talk with Alice about questions that matter to you, drawing on your personality profile and birth chart.",
      },
      {
        title: "Your personal birth chart",
        desc: "See where the planets were at the time and place of your birth.",
      },
      {
        title: "Your personality and birth chart",
        desc: "Compare the traits in your personality profile with the themes in your birth chart.",
      },
      {
        title: "Unlock compatibility readings",
        desc: "See your compatibility rank from S to C and explore how you might get along in love, friendship, and work.",
      },
    ]
  },
};
export default copy;
