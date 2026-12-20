// Run with Node 24 from the project root. The approved PNGs include their English lettering.
// node scripts/render-share-cards.mjs <directory of PNGs named by character slug>
import { mkdir, access } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { thirtyTwoCharacter } from "../src/lib/thirty-two-content/character-32.ts";
import { EN_RESULT_TYPES } from "../src/i18n/en/result.ts";

const input = process.argv[2];
if (!input) throw Error("Pass the directory containing all 32 English PNGs");
const output = "public/og-characters/en";
const cards = Object.entries(thirtyTwoCharacter).map(([id, { slug }]) => {
  if (!EN_RESULT_TYPES[id]?.essence) throw Error(`Missing English title for ${id}`);
  return { slug, source: join(input, slug + ".png") };
});
if (new Set(cards.map(card => card.slug)).size !== 32) throw Error("Expected 32 unique slugs");

// Check every input before replacing any published asset.
for (const { source } of cards) {
  await access(source);
  const { width, height, format } = await sharp(source).metadata();
  if (format !== "png" || width < 1200 || height < 630 || Math.abs(width / height - 1200 / 630) > 0.04) {
    throw Error(`Check image dimensions: ${source} (${width}x${height})`);
  }
}
await mkdir(output, { recursive: true });
for (const { slug, source } of cards) {
  await sharp(source)
    .resize(1200, 630, { fit: "fill" })
    .jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: "4:4:4" })
    .toFile(join(output, slug + ".jpg"));
}
console.log(`Exported ${cards.length} English cards. Run node scripts/i18n-media.mjs capture after review.`);
