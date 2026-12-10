import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { cautionCopingItemsFor } from "@/lib/caution-coping-items-32";
import {
  CAREER_RELATIONS_HEADING,
  LOVE_ENDURE_HEADING,
  resolveDeepDiveSections,
} from "@/lib/deep-dive-resolve";
import { classifyType } from "@/lib/diagnosis";
import { LOCK_SECTION_NAMES } from "@/lib/lock-section-names";
import { buildMoshimoScenes } from "@/lib/moshimo-resolve";
import { resolvePartTwo } from "@/lib/part-two-resolve";
import type { ResultItem } from "@/lib/result-items";
import { classifySixteenType } from "@/lib/sixteen-types";
import {
  allThirtyTwoTypeIds,
  classifyThirtyTwoType,
  selfContentFor,
  thirtyTwoEssence,
  type ThirtyTwoTypeId,
} from "@/lib/thirty-two-types";
import type { BigFiveDimension } from "@/lib/types";

const SOURCES = [
  "love_payoff_card",
  "love_endure_card",
  "career_fit_card",
  "career_relations_card",
  "scene_caution_card",
  "moshimo_card",
  "friend_dislike_card",
  "relations_card",
  "caution_lock_card",
] as const;

type Source = (typeof SOURCES)[number];
type Scores = Record<BigFiveDimension, number>;
type Text = { text: string; level?: 3 | 4 };
type Chapters = Record<Source, Text[]>;

// Each half of the 0–10 scale has one representative value. Use the
// classifier to discover which combination belongs to each type.
function representativeScores(): Map<ThirtyTwoTypeId, Scores> {
  const scoresByType = new Map<ThirtyTwoTypeId, Scores>();
  for (let combination = 0; combination < 32; combination++) {
    const score = (axis: number) => ((combination >> axis) & 1) ? 7.5 : 2.5;
    const scores = { O: score(0), C: score(1), E: score(2), A: score(3), N: score(4) };
    scoresByType.set(classifyThirtyTwoType(scores), scores);
  }
  return scoresByType;
}

function heading(text: string, level: 3 | 4 = 3): Text {
  return { text, level };
}

function gridText(items: readonly ResultItem[] = []): Text[] {
  return items.flatMap(({ heading: title, lead, body }) => [
    heading(title, 4),
    { text: lead },
    { text: body },
  ]);
}

function resolveChapters(typeId: ThirtyTwoTypeId, scores: Scores): Chapters {
  const deepDive = resolveDeepDiveSections(classifyType(scores), scores, {
    hasFullAccess: true,
  });
  const partTwo = resolvePartTwo(typeId, classifySixteenType(scores), scores, {
    unlocked: true,
  });
  // The UI renders all open scenes in one grid. Select the scenes whose
  // bodies are gated in the free result, using their positions in that grid.
  const freeScenes = buildMoshimoScenes(scores, false, "ja");
  const paidScenes = buildMoshimoScenes(scores, true, "ja").filter(
    (_, index) => freeScenes[index].locked,
  );

  function deepDiveText(key: "love" | "career", title: string): Text[] {
    const block = deepDive.find((section) => section.key === key)
      ?.blocks?.find((block) => block.heading === title && !block.locked);
    if (!block) return [];
    return [
      heading(block.heading),
      { text: block.body },
      ...gridText(block.items),
      { text: block.after ?? "" },
    ];
  }

  // MeResultPage shows the first caution paragraph for free. The paid
  // continuation appears above SceneCautionList and the coping grid below it.
  const caution = selfContentFor(typeId)[1];
  const remainingCaution = caution?.body.split("\n\n").slice(1) ?? [];
  const coping = cautionCopingItemsFor(typeId);

  return {
    love_payoff_card: deepDiveText("love", "あなたを好きになった人が読むトリセツ"),
    love_endure_card: deepDiveText("love", LOVE_ENDURE_HEADING),
    career_fit_card: deepDiveText("career", "あなたに合った働き方・避けたほうがいい職場"),
    career_relations_card: deepDiveText("career", CAREER_RELATIONS_HEADING),
    scene_caution_card: partTwo.sceneCautions ? [
      heading("シーン別の注意点"),
      ...partTwo.sceneCautions.flatMap(({ scene, body }) => [heading(scene, 4), { text: body }]),
    ] : [],
    moshimo_card: paidScenes.length ? [
      heading("もしもの時のあなた"),
      ...paidScenes.flatMap(({ title, body }) => [heading(title, 4), { text: body }]),
    ] : [],
    friend_dislike_card: partTwo.dislikable ? [
      heading("嫌われやすい性格"),
      ...partTwo.dislikable.flatMap(({ title, body }) => [heading(title, 4), { text: body }]),
    ] : [],
    relations_card: partTwo.relations ? [
      heading("周りの人が、あなたに言えずにいること"),
      ...partTwo.relations.flatMap(({ relation, body }) => [heading(relation, 4), { text: body }]),
    ] : [],
    caution_lock_card: [
      ...remainingCaution.map((text) => ({ text })),
      ...(coping ? [heading("残りの注意点と対処法"), ...gridText(coping)] : []),
    ],
  };
}

function countCharacters(text: string): number {
  return Array.from(text.replace(/[\s\p{White_Space}]/gu, "")).length;
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function findingList(findings: string[]): string {
  return findings.length ? findings.map((finding) => `- ${finding}`).join("\n") : "該当なし。";
}

function main() {
  const output = resolve("content-quality-out");
  const typesOutput = join(output, "types");
  const typeIds = allThirtyTwoTypeIds();
  const scoresByType = representativeScores();
  if (typeIds.length !== 32 || typeIds.some((id) => !scoresByType.has(id))) {
    throw new Error("Expected representative scores for all 32 types.");
  }

  mkdirSync(typesOutput, { recursive: true });
  const rows: (string | number)[][] = [["typeId", "typeName", ...SOURCES, "total"]];
  const totals = new Map<ThirtyTwoTypeId, number>();
  const sentences = new Map<string, Set<ThirtyTwoTypeId>>();
  const wording: string[] = [];
  const shortSections: string[] = [];
  const placeholders: string[] = [];

  for (const typeId of typeIds) {
    const scores = scoresByType.get(typeId)!;
    const typeName = thirtyTwoEssence(typeId);
    const chapters = resolveChapters(typeId, scores);
    const scoreLine = Object.entries(scores).map(([axis, score]) => `${axis}=${score}`).join(" / ");
    const markdown = [`# ${typeId} — ${typeName}`, `使用スコア（0〜10） ${scoreLine}`];
    const counts = SOURCES.map((source) => {
      markdown.push(`## ${source} — ${LOCK_SECTION_NAMES[source]}`);
      let count = 0;
      for (const { text, level } of chapters[source]) {
        if (!text) continue;
        markdown.push(level ? `${"#".repeat(level)} ${text}` : text);
        count += countCharacters(text);

        for (const paragraph of text.split("\n\n")) {
          const location = `${typeId} / ${source}`;
          const flaggedWords = paragraph.match(/…|アリス|わかる|解る|友だち|OCEAN|ビッグファイブ診断/gu);
          const tokens = paragraph.match(/\$\{|\b(?:undefined|null|NaN)\b|\{[\p{L}\p{N}_.-]+\}|〇〇/gu);
          if (flaggedWords) {
            wording.push(`${location}（${[...new Set(flaggedWords)].join("、")}） ${paragraph}`);
          }
          if (tokens) {
            placeholders.push(`${location}（${[...new Set(tokens)].join("、")}） ${paragraph}`);
          }
          for (const part of paragraph.split(/[。！？]/u)) {
            const sentence = part.trim();
            if (countCharacters(sentence) < 20) continue;
            const types = sentences.get(sentence) ?? new Set<ThirtyTwoTypeId>();
            types.add(typeId);
            sentences.set(sentence, types);
          }
        }
      }
      if (count < 100) shortSections.push(`${typeId} / ${source}（${count}字）`);
      return count;
    });
    const total = counts.reduce((sum, count) => sum + count, 0);
    totals.set(typeId, total);
    rows.push([typeId, typeName, ...counts, total]);
    writeFileSync(join(typesOutput, `${typeId}.md`), markdown.join("\n\n") + "\n");
  }

  const repeated = [...sentences]
    .filter(([, types]) => types.size >= 5)
    .sort(([, a], [, b]) => b.size - a.size)
    .map(([sentence, types]) => `${types.size}タイプ　${sentence}`);
  const sortedTotals = [...totals.values()].sort((a, b) => a - b);
  const median = (sortedTotals[15] + sortedTotals[16]) / 2;
  const outliers = [...totals].flatMap(([typeId, total]) => {
    const deviation = (total - median) / median;
    return Math.abs(deviation) > 0.25
      ? [`${typeId}（${total}字、中央値比 ${(deviation * 100).toFixed(1)}%）`]
      : [];
  });

  writeFileSync(join(output, "summary.csv"), rows.map((row) => row.map(csvCell).join(",")).join("\n") + "\n");
  writeFileSync(join(output, "checks.md"), [
    "# 購入者向け本文の機械チェック",
    "対象は、この作業ツリーの自己診断結果ページ（`/me/[token]`）に表示される日本語の完全版、32タイプ×9箇所です。各ファイルの使用スコアは高い軸を7.5、低い軸を2.5に設定し、既存の分類関数で検証しました。期間やタイムゾーンに依存しない静的な本文です。",
    "文字数は掲載した画面見出し・項目名・本文のUnicodeコードポイント数です。空白、Markdown記号、出力用の章ラベルとスコア情報は集計から除外しました。「もしもの時のあなた」は購入で開く場面とその親見出しを掲載しています。注意点の続きの段落は画面上でシーン別の注意点より先に表示されますが、ここでは対応する `caution_lock_card` にまとめています。",
    "## 1. 表記ルールに該当する文字列",
    findingList(wording),
    "## 2. 5タイプ以上で一致する20字以上の文",
    "各段落・見出しを「。！？」で区切り、前後の空白を除いた文字列で照合しました。同じタイプ内で何回出ても1タイプと数えます。",
    findingList(repeated),
    "## 3. 空または100字未満の箇所",
    findingList(shortSections),
    "## 4. プレースホルダー候補",
    findingList(placeholders),
    "## 5. 合計文字数が中央値から25%を超えて離れているタイプ",
    `最小 ${sortedTotals[0]}字 ／ 中央値 ${median}字 ／ 最大 ${sortedTotals[31]}字`,
    findingList(outliers),
    "## データベースが必要な表示差分",
    "通常の完全版は9箇所ともローカルで解決できます。別のプレミアム購入に紐づく生成済みの個別結果がある場合、`loadResultUpgradeForUser` が Supabase の `result_upgrades.reading` を購入者ごとに取得し、`resultUpgradeSelfSections` が表示文に割り当てます。そこで恋愛とキャリアの章（各2箇所のロック対象を含む）の見出しと本文、および `caution_lock_card` に対応する注意点の続きの段落が置き換わります。また「もしもの時のあなた」の場面一覧の手前に個別の見出しと本文が追加されます。これらの個別文は保存済みの購入者データが必要なため、今回の出力は通常の完全版を掲載しています。もしもの場面一覧と注意点の対処法グリッドは通常のリゾルバーで解決できます。",
    "",
  ].join("\n\n"));
  console.log(`Wrote ${typeIds.length} type files, summary.csv and checks.md to ${output}`);
  console.log(`Character totals: min ${sortedTotals[0]}, median ${median}, max ${sortedTotals[31]}`);
}

main();
