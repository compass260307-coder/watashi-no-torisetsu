import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import sharp from "sharp";
import { characterShareOgImagePath } from "../src/lib/og-images.ts";
import { thirtyTwoCharacter } from "../src/lib/thirty-two-content/character-32.ts";
import { EN_RESULT_TYPES } from "../src/i18n/en/result.ts";

test("each English result points to its own 1200x630 share card", async () => {
  const media = JSON.parse(readFileSync("src/i18n/catalog/media.json", "utf8"));
  const hashes = new Set();
  for (const id of Object.keys(EN_RESULT_TYPES)) {
    const { slug } = thirtyTwoCharacter[id];
    const path = locale => characterShareOgImagePath(slug, locale).split("?")[0];
    const base = `/og-characters/${slug}.jpg`;
    assert.equal(path("ja"), base);
    assert.equal(path("id"), base);
    assert.equal(path("ko"), `/og-characters/ko/${slug}.jpg`);
    assert.equal(path("en"), `/og-characters/en/${slug}.jpg`);
    const entry = media[base];
    assert.equal(entry.en.path, path("en"));
    assert.notEqual(entry.en.sha256, entry.default.sha256);
    assert.notEqual(entry.en.sha256, entry.ko.sha256);
    hashes.add(entry.en.sha256);
    const { format, width, height } = await sharp("public" + path("en")).metadata();
    assert.deepEqual([format, width, height], ["jpeg", 1200, 630], slug);
  }
  assert.equal(hashes.size, 32);
});
