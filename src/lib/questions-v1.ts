import type { Question } from "./types";

const definitions: Omit<Question, "text">[] = [
  // ====== E - 主張力 (Assertiveness) Q1-Q5 ======
  { id: 1, facetId: "E_assertiveness", dimension: "E", reversed: false },
  { id: 2, facetId: "E_assertiveness", dimension: "E", reversed: false },
  { id: 3, facetId: "E_assertiveness", dimension: "E", reversed: true },
  { id: 4, facetId: "E_assertiveness", dimension: "E", reversed: false },
  { id: 5, facetId: "E_assertiveness", dimension: "E", reversed: true },

  // ====== E - 温かさ (Warmth) Q6-Q10 ======
  { id: 6, facetId: "E_warmth", dimension: "E", reversed: false },
  { id: 7, facetId: "E_warmth", dimension: "E", reversed: false },
  { id: 8, facetId: "E_warmth", dimension: "E", reversed: true },
  { id: 9, facetId: "E_warmth", dimension: "E", reversed: false },
  { id: 10, facetId: "E_warmth", dimension: "E", reversed: true },

  // ====== A - 協力性 (Cooperation) Q11-Q15 ======
  { id: 11, facetId: "A_cooperation", dimension: "A", reversed: false },
  { id: 12, facetId: "A_cooperation", dimension: "A", reversed: false },
  { id: 13, facetId: "A_cooperation", dimension: "A", reversed: true },
  { id: 14, facetId: "A_cooperation", dimension: "A", reversed: false },
  { id: 15, facetId: "A_cooperation", dimension: "A", reversed: true },

  // ====== A - 共感性 (Sympathy) Q16-Q20 ======
  { id: 16, facetId: "A_sympathy", dimension: "A", reversed: false },
  { id: 17, facetId: "A_sympathy", dimension: "A", reversed: false },
  { id: 18, facetId: "A_sympathy", dimension: "A", reversed: true },
  { id: 19, facetId: "A_sympathy", dimension: "A", reversed: false },
  { id: 20, facetId: "A_sympathy", dimension: "A", reversed: true },

  // ====== O - 冒険性 (Adventurousness) Q21-Q25 ======
  { id: 21, facetId: "O_adventurousness", dimension: "O", reversed: false },
  { id: 22, facetId: "O_adventurousness", dimension: "O", reversed: false },
  { id: 23, facetId: "O_adventurousness", dimension: "O", reversed: true },
  { id: 24, facetId: "O_adventurousness", dimension: "O", reversed: false },
  { id: 25, facetId: "O_adventurousness", dimension: "O", reversed: true },

  // ====== O - 想像力 (Imagination) Q26-Q30 ======
  { id: 26, facetId: "O_imagination", dimension: "O", reversed: false },
  { id: 27, facetId: "O_imagination", dimension: "O", reversed: false },
  { id: 28, facetId: "O_imagination", dimension: "O", reversed: true },
  { id: 29, facetId: "O_imagination", dimension: "O", reversed: false },
  { id: 30, facetId: "O_imagination", dimension: "O", reversed: true },

  // ====== C - 達成欲求 (Achievement) Q31-Q35 ======
  { id: 31, facetId: "C_achievement", dimension: "C", reversed: false },
  { id: 32, facetId: "C_achievement", dimension: "C", reversed: false },
  { id: 33, facetId: "C_achievement", dimension: "C", reversed: true },
  { id: 34, facetId: "C_achievement", dimension: "C", reversed: false },
  { id: 35, facetId: "C_achievement", dimension: "C", reversed: true },

  // ====== C - 秩序性 (Orderliness) Q36-Q40 ======
  { id: 36, facetId: "C_orderliness", dimension: "C", reversed: false },
  { id: 37, facetId: "C_orderliness", dimension: "C", reversed: false },
  { id: 38, facetId: "C_orderliness", dimension: "C", reversed: true },
  { id: 39, facetId: "C_orderliness", dimension: "C", reversed: false },
  { id: 40, facetId: "C_orderliness", dimension: "C", reversed: true },

  // ====== N - 感情爆発 (Volatility) Q41-Q45 ======
  { id: 41, facetId: "N_volatility", dimension: "N", reversed: false },
  { id: 42, facetId: "N_volatility", dimension: "N", reversed: false },
  { id: 43, facetId: "N_volatility", dimension: "N", reversed: true },
  { id: 44, facetId: "N_volatility", dimension: "N", reversed: false },
  { id: 45, facetId: "N_volatility", dimension: "N", reversed: true },

  // ====== N - 不安 (Anxiety) Q46-Q50 ======
  { id: 46, facetId: "N_anxiety", dimension: "N", reversed: false },
  { id: 47, facetId: "N_anxiety", dimension: "N", reversed: false },
  { id: 48, facetId: "N_anxiety", dimension: "N", reversed: true },
  { id: 49, facetId: "N_anxiety", dimension: "N", reversed: false },
  { id: 50, facetId: "N_anxiety", dimension: "N", reversed: true },
];

// 採点項目は言語共通。翻訳辞書から取り込むのは設問文だけ。
export function localizeQuestionsV1(texts: typeof import("../i18n/catalog/self-v1/ja.json")): Question[] {
  return definitions.map(q => ({ ...q, text: texts[`q${q.id}` as keyof typeof texts] }));
}
