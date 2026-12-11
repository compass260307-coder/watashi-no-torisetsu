// タロット (テーマ別3枚引き) の結果に添える、その人のタイプの一言 (日本語、2026-12-11)。
// それまでの結果はカードだけで決まり、性格 (32タイプ) に一度も触れていなかった。
// テーマごとに見る軸を1つ決め、高い・低いで文を変える。文はカードに依らない。
import { classifyThirtyTwoType, type ThirtyTwoTypeId } from "@/lib/thirty-two-types";
import { thirtyTwoCharacter } from "@/lib/thirty-two-content/character-32";
import type { TarotTheme } from "@/components/tarot/tarot-themes";

type Scores = Parameters<typeof classifyThirtyTwoType>[0];

export type TarotTypeNote = { name: string; text: string };

// 恋愛は情緒の揺れやすさ (N)、仕事は誠実性 (C)、友達は外向性 (E) を見る。
const LINES: Partial<Record<TarotTheme, { axis: "N" | "C" | "E"; high: string; low: string }>> = {
  love: {
    axis: "N",
    high: "相手のちょっとした変化にすぐ気づける人。そのぶん、返事を待つ時間が長く感じることもあるよね。2枚目と3枚目のヒントは、その気づく力を、自分の気持ちを確かめるほうにも使ってみて。",
    low: "相手の気分に振り回されず、どっしり構えていられる人。そのぶん、自分の気持ちを言葉にするのを後回しにしがちかも。2枚目と3枚目のヒントは、「うれしい」「さみしい」を一言で伝えるきっかけにしてみて。",
  },
  work: {
    axis: "C",
    high: "段取りよく、最後まできちんと仕上げられる人。そのぶん、自分にも「ちゃんとしなきゃ」を求めすぎることもあるよね。2枚目と3枚目のヒントは、「ここまでできたら十分」を決めるきっかけにしてみて。",
    low: "その場の流れに合わせて、柔らかく動ける人。そのぶん、あとから「どこまで進んだっけ」と迷うこともあるよね。2枚目と3枚目のヒントは、次にやることを一つだけ書き出すきっかけにしてみて。",
  },
  friendship: {
    axis: "E",
    high: "人の輪の中で、場を明るくできる人。そのぶん、周りに気を配るうちに、自分の本音を後回しにすることもあるよね。2枚目と3枚目のヒントは、仲のいい一人に、今の気持ちを少しだけ話すきっかけにしてみて。",
    low: "少人数で、じっくり関係を深められる人。そのぶん、話すタイミングを逃して、ひとりで考え込むこともあるよね。2枚目と3枚目のヒントは、話しやすい一人に、短いメッセージを送るきっかけにしてみて。",
  },
};

export function tarotTypeNoteJa(scores: unknown, theme: TarotTheme | undefined): TarotTypeNote | null {
  if (!theme || !scores || typeof scores !== "object") return null;
  const lines = LINES[theme];
  if (!lines) return null;
  const value = Number((scores as Record<string, unknown>)[lines.axis]);
  if (!Number.isFinite(value)) return null;
  let id: ThirtyTwoTypeId;
  try {
    id = classifyThirtyTwoType(scores as Scores);
  } catch {
    return null;
  }
  const name = thirtyTwoCharacter[id]?.name;
  if (!name) return null;
  return { name, text: `${name}のあなたは、${value >= 5 ? lines.high : lines.low}` };
}
