// Keep production bundles, local secrets and Cloudflare deployment configuration out of QA.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { isolatedEnvironment } from "./cf-isolation.mjs";

const root = resolve(import.meta.dirname, "..");
const work = mkdtempSync(join(tmpdir(), "watashi-cf-qa-"));
const env = { ...isolatedEnvironment(process.env), HOME: work, npm_config_cache: join(homedir(), ".npm") };
const run = (command, ...args) => execFileSync(command, args, { cwd: work, env, stdio: "inherit" });
try {
  const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], { cwd: root, encoding: "utf8" });
  for (const file of files.split("\0")) {
    if (!file || file === "AGENTS.md" || /(^|\/)(?:\.env|\.dev\.vars|\.npmrc|\.wrangler|\.next|\.open-next|node_modules)(?:\.|\/|$)/.test(file)) continue;
    const source = join(root, file);
    if (!existsSync(source)) continue; // tracked deletion
    if (!lstatSync(source).isFile()) throw new Error("Only ordinary files may enter the QA build");
    const dest = join(work, file);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(source, dest);
  }
  run("npm", "ci", "--offline", "--no-audit", "--no-fund");
  run("npm", "run", "cf:build");
  run("node_modules/.bin/opennextjs-cloudflare", "populateCache", "local");
  run("node_modules/.bin/wrangler", "deploy", "--dry-run", "--env=production", "--outdir=qa-worker");
  run(process.execPath, "scripts/run-cf-isolated.mjs");
} finally {
  rmSync(work, { recursive: true, force: true, maxRetries: 3 });
}
