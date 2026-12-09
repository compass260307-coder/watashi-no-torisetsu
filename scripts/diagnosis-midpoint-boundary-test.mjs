// 採点の境界 (5.0) の確かめ。2 つのファセットの平均が計算上ちょうど 5.0 になる回答は、
// どの組み合わせでも高い側に判定される (小数の誤差で 4.999999999999999 になり、低い側に
// 判定されていた組み合わせがあった: 片方の 5 問の合計が 7、もう片方が 33)。
// Run: node --experimental-strip-types scripts/diagnosis-midpoint-boundary-test.mjs
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { extname } from "node:path";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      return nextResolve(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context);
    }
    if (specifier.startsWith(".") && !extname(specifier) && context.parentURL?.endsWith(".ts")) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});

const { calculateScores, diagnose } = await import("../src/lib/diagnosis.ts");
const { questions } = await import("../src/lib/questions.ts");
const { questionsV2 } = await import("../src/lib/questions-v2.ts");

const DIMENSIONS = ["E", "A", "O", "C", "N"];

// 5 問の (逆転を戻したあとの) 合計が sum になる回答の並び。各回答は 1〜7。
function spread(sum) {
  const values = [1, 1, 1, 1, 1];
  let rest = sum - 5;
  for (let i = 0; i < 5 && rest > 0; i++) {
    const add = Math.min(6, rest);
    values[i] += add;
    rest -= add;
  }
  assert.equal(values.reduce((a, b) => a + b, 0), sum);
  return values;
}

// dim の 2 ファセットの合計を sumA / sumB にし、ほかの質問はすべて 4 (中央) にした回答。
function answersFor(questionSet, dim, sumA, sumB) {
  const facets = [...new Set(questionSet.filter((q) => q.facetId.startsWith(`${dim}_`)).map((q) => q.facetId))];
  assert.equal(facets.length, 2);
  const pools = { [facets[0]]: spread(sumA), [facets[1]]: spread(sumB) };
  const answers = {};
  for (const question of questionSet) {
    const normalized = pools[question.facetId]?.pop() ?? 4;
    answers[question.id] = question.reversed ? 8 - normalized : normalized;
  }
  return answers;
}

let midpointCases = 0;
for (const [name, questionSet] of [["v1", questions], ["v2", questionsV2]]) {
  assert.equal(questionSet.length, 50);
  for (const dim of DIMENSIONS) {
    for (let sumA = 5; sumA <= 35; sumA++) {
      for (let sumB = 5; sumB <= 35; sumB++) {
        const answers = answersFor(questionSet, dim, sumA, sumB);
        const score = calculateScores(answers, questionSet)[dim];
        const label = `${name} ${dim} sums ${sumA}+${sumB}`;
        // 10 問の合計 S に対して、点数は (S - 10) / 6。隣の値とは 1/6 離れている。
        const exact = (sumA + sumB - 10) / 6;
        assert.ok(Math.abs(score - exact) < 1e-9, `${label}: ${score} is not ${exact}`);
        if (sumA + sumB === 40) {
          midpointCases++;
          assert.equal(score, 5, `${label}: the midpoint must be exactly 5`);
        } else {
          // 境界以外の点数は、これまでの計算結果と 1 桁も変わらない。
          const facetA = ((sumA / 5 - 1) / 6) * 10;
          const facetB = ((sumB / 5 - 1) / 6) * 10;
          assert.equal(score, (facetA + facetB) / 2, `${label}: non-midpoint scores must not change`);
        }
        assert.equal(score >= 5, sumA + sumB >= 40, `${label}: wrong side of the midpoint`);
      }
    }
  }
  // 判定まで通す: E・A・O がすべて境界 (7 と 33) なら、3 つとも高い側のタイプになる。
  const answers = {};
  for (const dim of DIMENSIONS) Object.assign(answers, Object.fromEntries(
    Object.entries(answersFor(questionSet, dim, 7, 33)).filter(([id]) => questionSet.find((q) => q.id === Number(id)).facetId.startsWith(`${dim}_`)),
  ));
  const result = diagnose(answers, questionSet);
  assert.equal(result.typeId, "festival-sun", `${name}: midpoint E/A/O must be high`);
  assert.equal(result.cModifier, "C");
  assert.equal(result.nModifier, "N");
}
console.log(`PASS: ${midpointCases} midpoint answer patterns score exactly 5 and land on the high side; other scores unchanged`);
