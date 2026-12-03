// 下のメニューの「友達診断」タブの上に出す吹き出しの文言 (日本語のみ)。
//
// - 1回目 (結果ページに着いた直後): 「友達診断はここから！」。自己診断の結果を待つ画面の最後の1枚
//   「友達診断はここからできるよ！」(i18n/ja/diagnosis.ts) から受け継ぐ言葉なので変えない。
// - 2回目以降 (「あなたの注意点」の章の手前まで読んだとき。result/TakoBubbleReplayTrigger.tsx):
//   「友達から見たあなたは？」(2026-12-02〜)。場所だけでなく、友達診断で分かること
//   (友達から見た自分) を伝える。
// - 結果ページを開いている間に友達の新しい回答が届いたとき (result/TakoAnswerWatchOnResult.tsx):
//   「友達の回答が届きました！」(2026-12-03〜)。友達診断ページを見るまでは、何回目でもこの文言。
//
// 開発中だけ URL の ?bubbleCopy=here|seen|arrived で文言を固定でき、?bubbleHold=1 で吹き出しを
// 出したままにできる (見比べ・撮影用)。
export type TakoBubbleCopy = "here" | "seen" | "arrived";

export const TAKO_BUBBLE_COPY_TEXT: Record<TakoBubbleCopy, string> = {
  here: "友達診断はここから！",
  seen: "友達から見たあなたは？",
  arrived: "友達の回答が届きました！",
};

/** 何回目の吹き出しか (0 = 着いた直後) から文言を決める。 */
export function takoBubbleCopyForRound(round: number): TakoBubbleCopy {
  return round > 0 ? "seen" : "here";
}

export function isTakoBubbleCopy(value: unknown): value is TakoBubbleCopy {
  return value === "here" || value === "seen" || value === "arrived";
}
