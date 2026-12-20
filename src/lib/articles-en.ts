import { article as oceanShindan } from "./article-content/en/ocean-shindan";
import { article as sixteenTypesVsOcean } from "./article-content/en/sixteen-types-vs-ocean";
import { article as kaihousei } from "./article-content/en/kaihousei";
import { article as seijitsusei } from "./article-content/en/seijitsusei";
import { article as gaikousei } from "./article-content/en/gaikousei";
import { article as kyouchousei } from "./article-content/en/kyouchousei";
import { article as shinkeishoKeiko } from "./article-content/en/shinkeisho-keiko";
import { article as torisetsuTsukurikata } from "./article-content/en/torisetsu-tsukurikata";
import { article as johariNoMado } from "./article-content/en/johari-no-mado";
import { article as seikakuAisho } from "./article-content/en/seikaku-aisho";
import { article as takoBunseki } from "./article-content/en/tako-bunseki";
import { article as oceanKekkaYomikata } from "./article-content/en/ocean-kekka-yomikata";
import { article as jikoHyokaTashaHyoka } from "./article-content/en/jiko-hyoka-tasha-hyoka";
import { article as tomodachiKotowarikata } from "./article-content/en/tomodachi-kotowarikata";

export const EN_ARTICLE_CATEGORIES = [
  "Foundations",
  "Self-understanding",
  "Friends & relationships",
] as const;

export type EnArticleCategory = (typeof EN_ARTICLE_CATEGORIES)[number];

export type EnArticleSection = {
  heading: string;
  paragraphs: string[];
  list?: { term: string; body: string }[];
};

export type EnArticle = {
  slug: string;
  title: string;
  listTitle: string;
  description: string;
  category: EnArticleCategory;
  published: string;
  updated?: string;
  image: string;
  imageAlt: string;
  lead: string[];
  sections: EnArticleSection[];
};

export const EN_ARTICLES: EnArticle[] = [
  oceanShindan,
  sixteenTypesVsOcean,
  kaihousei,
  seijitsusei,
  gaikousei,
  kyouchousei,
  shinkeishoKeiko,
  torisetsuTsukurikata,
  johariNoMado,
  seikakuAisho,
  takoBunseki,
  oceanKekkaYomikata,
  jikoHyokaTashaHyoka,
  tomodachiKotowarikata,
];

export function getEnArticle(slug: string): EnArticle | undefined {
  return EN_ARTICLES.find((article) => article.slug === slug);
}

const RELATED: Record<string, string[]> = {
  "ocean-kekka-yomikata": ["ocean-shindan", "torisetsu-tsukurikata", "sixteen-types-vs-ocean"],
  "jiko-hyoka-tasha-hyoka": ["tako-bunseki", "johari-no-mado", "torisetsu-tsukurikata"],
  "tomodachi-kotowarikata": ["kyouchousei", "seikaku-aisho", "gaikousei"],
  "ocean-shindan": ["sixteen-types-vs-ocean", "kaihousei", "tako-bunseki"],
  "sixteen-types-vs-ocean": ["ocean-shindan", "torisetsu-tsukurikata", "johari-no-mado"],
  kaihousei: ["ocean-shindan", "seijitsusei", "gaikousei"],
  seijitsusei: ["ocean-shindan", "kaihousei", "kyouchousei"],
  gaikousei: ["ocean-shindan", "kyouchousei", "seikaku-aisho"],
  kyouchousei: ["ocean-shindan", "gaikousei", "seikaku-aisho"],
  "shinkeisho-keiko": ["ocean-shindan", "johari-no-mado", "torisetsu-tsukurikata"],
  "torisetsu-tsukurikata": ["johari-no-mado", "tako-bunseki", "ocean-shindan"],
  "johari-no-mado": ["tako-bunseki", "torisetsu-tsukurikata", "ocean-shindan"],
  "seikaku-aisho": ["kyouchousei", "gaikousei", "tako-bunseki"],
  "tako-bunseki": ["johari-no-mado", "torisetsu-tsukurikata", "seikaku-aisho"],
};

export function getEnRelatedArticles(slug: string): EnArticle[] {
  return (RELATED[slug] ?? [])
    .map((relatedSlug) => getEnArticle(relatedSlug))
    .filter((article): article is EnArticle => Boolean(article));
}
