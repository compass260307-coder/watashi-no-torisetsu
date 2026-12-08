import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";

// DB エミュレータ、起動済みサーバー、ブラウザを使う検査は手動で実行する。
const manual = new Set([
  "purchase-conversion-migration-test.mjs",
  "result-upgrade-locale-migration-test.mjs",
  "static-asset-recovery-routing-test.mjs",
  "google-login-test.mjs",
]);
const tests = readdirSync(new URL("./", import.meta.url))
  .filter(name => /[-.]test\.(?:cjs|mjs)$/.test(name) && !name.endsWith("-browser-test.mjs") && !manual.has(name))
  .sort();
const checks = [
  "verify-commerce-catalog.mjs",
  "verify-public-assets.mjs",
  "verify-english-parity.mjs",
  "verify-indonesian-parity.mjs",
  "verify-korean-me-content.mjs",
  "verify-korean-surface.mjs",
  ...tests,
];

for (const file of checks) {
  console.log(`\n> ${file}`);
  const result = spawnSync(process.execPath, [
    "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "--experimental-strip-types",
    `scripts/${file}`,
  ], { stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
console.log(`\nPassed ${checks.length} offline scripts.`);
