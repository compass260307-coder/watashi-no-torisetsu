// 「もしもの時」12場面を、32タイプそれぞれの代表スコア（高い軸7.5・低い軸2.5）で書き出す（読み取り専用）。
// 使い方: npx tsx scripts/content-quality/dump-moshimo.ts > out.json
import { buildMoshimoScenes } from "../../src/lib/moshimo-resolve";
import { classifyThirtyTwoType, type ThirtyTwoTypeId } from "../../src/lib/thirty-two-types";
import { thirtyTwoCharacter } from "../../src/lib/thirty-two-content/character-32";
import type { BigFiveDimension } from "../../src/lib/types";

const dims: BigFiveDimension[] = ["O", "C", "E", "A", "N"];
const out: Record<string, unknown> = {};
for (let mask = 0; mask < 32; mask++) {
  const scores = Object.fromEntries(dims.map((d, i) => [d, mask & (1 << i) ? 7.5 : 2.5])) as Record<BigFiveDimension, number>;
  const id = classifyThirtyTwoType(scores) as ThirtyTwoTypeId;
  const c = thirtyTwoCharacter[id];
  out[id] = {
    essence: c.essence,
    oneLiner: c.oneLiner,
    catchphrase: c.catchphrase,
    zukanDesc: c.zukanDesc,
    scores,
    scenes: buildMoshimoScenes(scores, true, "ja").map((s, i) => ({ no: i + 1, title: s.title, body: s.body, paid: s.locked === false && buildMoshimoScenes(scores, false, "ja")[i].locked })),
  };
}
console.log(JSON.stringify(out, null, 2));
