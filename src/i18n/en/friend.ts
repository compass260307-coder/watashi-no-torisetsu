import type { BigFiveDimension } from "@/lib/types";

export const EN_DIMENSIONS: Record<
  BigFiveDimension,
  { label: string; low: string; high: string }
> = {
  E: { label: "Extraversion", low: "Reserved", high: "Outgoing" },
  A: { label: "Agreeableness", low: "Independent", high: "Cooperative" },
  O: { label: "Openness", low: "Practical", high: "Imaginative" },
  C: { label: "Conscientiousness", low: "Flexible", high: "Organized" },
  N: { label: "Emotional sensitivity", low: "Steady", high: "Sensitive" },
};
