import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { extname } from "node:path";
import { EN_RESULT_TYPES } from "../src/i18n/en/result.ts";

const root = new URL("../src/", import.meta.url);
const hooks = registerHooks({
  resolve(specifier,context,next) {
    if (context.parentURL?.startsWith(root.href)) {
      if (specifier.startsWith("@/")) specifier = new URL(specifier.slice(2),root).href;
      if ((specifier.startsWith(".") || specifier.startsWith(root.href)) && !extname(specifier)) specifier += ".ts";
    }
    return next(specifier,context);
  },
});
const types = await import("../src/lib/thirty-two-types.ts");
const en = await import("../src/i18n/en/me.ts");
const { enFriendInsights } = await import("../src/lib/en-friend-insights.ts");
const { friendComparisons, friendSummary } = await import("../src/i18n/en/friend-comparisons.ts");
hooks.deregister();

const { paidInsights } = await import("../src/i18n/en/paid-insights.ts");
const { socialExamples } = await import("../src/i18n/en/social-examples.ts");
const sceneCopy = new Set();
const socialCopy = new Set();
const examples = new Set();
const seen = new Set();
const intros = new Set();
const openings = [new Set(), new Set(), new Set()];
for (let mask=0;mask<32;mask++) {
  const scores = Object.fromEntries([..."OCEAN"].map((d,i)=>[d,mask & (1 << i) ? 8 : 2]));
  const id = types.classifyThirtyTwoType(scores);
  seen.add(id);
  const self = en.buildEnSelfSections(id,scores);
  assert.equal(self.length,3);
  self.forEach((section,i) => {
    const paragraphs = section.body.split("\n\n");
    assert.equal(paragraphs.length,[4,4,2][i]);
    assert.ok(paragraphs.every(p => p.trim()));
    assert.doesNotMatch(section.body,/\byou(?:r|rs|rself)?\b/i);
    openings[i].add(paragraphs[0]);
  });
  assert.equal(en.enDetailedProfile(id).core,self[0].body.split("\n")[0]);
  intros.add(self[0].body.split("\n")[0]);
  const insight = paidInsights[id];
  const chapters = [insight.closeness, insight.repair, insight.fit, insight.team];
  const relationships = [insight.friends, insight.partner, insight.family, insight.work];
  const additions = [...chapters, ...relationships.flatMap(r => [r.view, r.action])];
  for (const text of additions) {
    assert.ok(text.trim() && !examples.has(text), id);
    examples.add(text);
  }
  const { likable, strengths, cautions } = socialExamples[id];
  const social = [...likable, ...strengths, ...cautions];
  assert.deepEqual([likable.length, strengths.length, cautions.length], [4, 6, 6]);
  for (const text of social) {
    assert.ok(text.trim() && !socialCopy.has(text), id);
    socialCopy.add(text);
  }
  for (const unlocked of [false,true]) {
    const deep = en.buildEnDeepDiveSections(id,scores,unlocked);
    const part = en.buildEnPartTwo(id,scores,unlocked);
    const scenes = en.buildEnMoshimoScenes(scores,unlocked);
    assert.deepEqual(part.likable, likable);
    assert.equal(part.weapons.length, strengths.length);
    strengths.forEach((text, i) => assert.ok(part.weapons[i].body.endsWith(text), id));
    if (unlocked) {
      assert.equal(part.dislikable.length, cautions.length);
      cautions.forEach((text, i) => assert.ok(part.dislikable[i].body.endsWith(text), id));
    }
    assert.equal(part.locked,!unlocked);
    assert.equal(Boolean(part.relations),unlocked);
    if (unlocked) {
      const bodies = deep.flatMap(section => section.blocks.slice(1).map(block => block.body));
      chapters.forEach((text, i) => assert.ok(bodies[i].includes(text), id));
      relationships.forEach(({view, action}, i) => {
        assert.ok(part.relations[i].body.includes(view), id);
        assert.ok(part.sceneCautions[[0,1,3,2][i]].body.includes(action), id);
      });
    } else {
      assert.equal(part.sceneCautions, null);
      assert.equal(part.dislikable, null);
      const free = JSON.stringify([self, deep, part, scenes]);
      for (const text of [...additions, ...cautions]) assert.ok(!free.includes(text), id);
    }
    assert.equal(scenes.length,12);
    for (const section of deep) {
      assert.ok(section.blocks.length >= 3);
      assert.equal(section.blocks.some(b=>b.locked),!unlocked);
      for (const block of section.blocks) assert.equal(Boolean(block.body),!block.locked);
    }
    const freeSceneKeys = ["A bee appears", "A stopped elevator", "Something feels wrong", "A sudden blackout"];
    const preview = en.buildEnMoshimoScenes(scores, false);
    assert.deepEqual(preview.filter(s => !s.locked).map(s => s.chipLabel), freeSceneKeys);
    for (const [i, scene] of scenes.entries()) {
      if (!unlocked && scene.locked) {
        assert.equal(scene.body, "");
        continue;
      }
      assert.equal(scene.locked, false);
      assert.ok(scene.body.includes(EN_RESULT_TYPES[id].essence), id);
      if (!preview[i].locked) assert.deepEqual(scene, preview[i]);
      if (unlocked) {
        assert.ok(!sceneCopy.has(scene.body), scene.title);
        sceneCopy.add(scene.body);
      }
    }
    assert.doesNotMatch(JSON.stringify([EN_RESULT_TYPES[id],self,deep,part,scenes]),/[ぁ-んァ-ン一-龥가-힣]|\bundefined\b/);
  }
}
assert.equal(sceneCopy.size, 384);
assert.equal(socialCopy.size, 512);
assert.deepEqual(openings.map(set => set.size),[32,32,32]);
assert.deepEqual(seen,new Set(Object.keys(EN_RESULT_TYPES)));
console.log(seen.size,"English types, free and unlocked; distinct opening paragraphs:",intros.size);

const comparisonTexts = new Set();
for (const key of "OCEAN") {
  for (const [self, friend, variant] of [
    [40, 51, "friendHigher"], [51, 40, "friendLower"],
    [30, 40, "bothLow"], [70, 60, "bothHigh"],
    [45, 55, "middle"], [50, 50, "middle"],
    [0, 0, "bothLow"], [100, 100, "bothHigh"],
  ]) {
    const result = enFriendInsights({ [key]: self / 10 }, { [key]: friend / 10 });
    const item = result.comparisons.find(entry => entry.key === key);
    const copy = friendComparisons[key][variant];
    assert.equal(item.selfPercent, self);
    assert.equal(item.otherPercent, friend);
    for (const [field, text] of Object.entries(copy)) {
      assert.ok(text.trim());
      assert.equal(item[field], text);
      comparisonTexts.add(text);
    }
    assert.equal(result.headline, self === friend ? friendSummary.same :
      Math.abs(self - friend) <= 10 ? friendSummary.close : friendSummary.difference);
    const report = [result.focus.story, ...result.nurture.map(x => x.body)].join(" ");
    for (const row of result.comparisons) {
      assert.equal(report.split(row.story).length, 2);
      assert.ok(report.includes(row.tip));
      assert.ok(result.traps.some(x => x.body === row.caution));
    }
  }
}
assert.equal(comparisonTexts.size, 100);
const tie = enFriendInsights({ E: 3, A: 7 }, { E: 7, A: 3 });
assert.equal(tie.headline, friendSummary.tie);
assert.equal(tie.focus.key, "E");
assert.equal(tie.compatibility, friendSummary.partial);
const far = enFriendInsights({ O: 1, C: 1, E: 1, A: 1, N: 1 }, { O: 9, C: 9, E: 9, A: 9, N: 9 });
assert.equal(far.compatibility, friendSummary.different);
console.log("English friend comparisons verified:", comparisonTexts.size, "distinct stories, tips, cautions and prompts");
