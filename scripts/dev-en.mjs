import { execFileSync, spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parseEnv } from "node:util";
import { pathToFileURL } from "node:url";
import { inspectDevelopmentEnvironment } from "./check-dev-env.mjs";

const root = resolve(import.meta.dirname, "..");
const origin = "http://127.0.0.1:3476";
const database = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"];
const stripe = ["STRIPE_SECRET_KEY", "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "STRIPE_WEBHOOK_SECRET"];
const pick = (source, names) => Object.fromEntries(names.map(name => [name, source[name] ?? ""]));

export function localProfile(settings, checkout = false) {
  const env = {
    ...pick(settings, database),
    ...pick(checkout ? settings : {}, stripe),
    NODE_ENV: "development", NEXT_PUBLIC_SITE_URL: origin, LOGIN_MAIL_MODE: "preview",
    NEXT_PUBLIC_DISABLE_THIRD_PARTY_MEASUREMENT: "1", SITE_NOINDEX: "1",
    NEXT_TELEMETRY_DISABLED: "1", WATCHPACK_POLLING: "true",
    RESEND_API_KEY: "", ANTHROPIC_API_KEY: "", CLAUDE_API_KEY: "",
    GOOGLE_CLIENT_ID: "", GOOGLE_CLIENT_SECRET: "",
  };
  const check = inspectDevelopmentEnvironment({ ...env, ...pick(settings, stripe) }, { checkout });
  for (const name of Object.keys(settings)) {
    if (![...database, ...stripe, "STRIPE_PRICE_FULL_ACCESS"].includes(name) && settings[name]) {
      check.errors.push("Unexpected setting in .env.en.local. Only development DB and test checkout settings are accepted.");
      break;
    }
  }
  if (checkout && settings.STRIPE_PRICE_FULL_ACCESS) {
    if (!/^price_[a-zA-Z0-9]+$/.test(settings.STRIPE_PRICE_FULL_ACCESS)) check.errors.push("Invalid Stripe price ID.");
    else env.STRIPE_PRICE_FULL_ACCESS = settings.STRIPE_PRICE_FULL_ACCESS;
  }
  return { ...check, env };
}

function readSettings() {
  // Next automatically reloads these files, including after startup.
  if ([".env", ".env.local", ".env.development", ".env.development.local"].some(name => existsSync(resolve(root, name)))) {
    throw new Error("Use a dedicated worktree without Next.js .env files. Use .env.en.local only.");
  }
  const file = resolve(root, ".env.en.local");
  const settings = existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {};
  if (database.some(name => name in settings)) return settings;
  const common = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd: root, encoding: "utf8" }).trim();
  const shared = resolve(dirname(common), ".env.local");
  return { ...pick(existsSync(shared) ? parseEnv(readFileSync(shared, "utf8")) : {}, database), ...settings };
}

async function main() {
  const [mode, ...args] = process.argv.slice(2);
  const checkout = args.includes("--checkout");
  if (!["start", "check", "verify"].includes(mode) || args.some(arg => arg !== "--checkout") || (mode === "verify" && checkout)) {
    throw new Error("Use check or start with optional --checkout, or verify without options.");
  }
  if (process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production") throw new Error("Production shell rejected.");
  const settings = readSettings();
  const { env, errors, warnings } = localProfile(settings, checkout);
  for (const warning of warnings) console.warn("WARN", warning);
  for (const error of errors) console.error("FAIL", error);
  const missing = stripe.filter(name => !settings[name]);
  console.log("Stripe", missing.length ? "missing " + missing.join(", ") : checkout ? "test configuration only" : "off");
  console.log("Mail preview only. External mail, Google OAuth, paid AI and ad measurement disabled.");
  if (errors.length) throw new Error("Unsafe or incomplete local configuration.");
  console.log("PASS watashi-dev configuration.", origin + "/en");
  if (mode === "check") return;

  const verify = mode === "verify";
  if (verify) {
    for (const name of ["dev-en.test", "english-ai-language-test", "english-alice-language-test", "full-access-status-regression-test", "checkout-commerce-disclosure-test"]) {
      execFileSync(process.execPath, ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "scripts/" + name + ".mjs"], {
        cwd: root, env: pick(process.env, ["PATH", "HOME", "TMPDIR", "LANG"]), stdio: "inherit",
      });
    }
  }
  const child = spawn(process.execPath, [resolve(root, "node_modules/next/dist/bin/next"), "dev", "--webpack", "--hostname", "127.0.0.1", "--port", "3476"], {
    cwd: root, env: { ...pick(process.env, ["PATH", "HOME", "TMPDIR", "LANG"]), ...env },
    stdio: verify ? ["ignore", "pipe", "inherit"] : "inherit",
  });
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => child.kill(signal));
  const exited = new Promise((resolveExit, reject) => {
    child.once("error", reject);
    child.once("exit", code => resolveExit(code ?? 1));
  });
  if (!verify) { process.exitCode = await exited; return; }
  try {
    await new Promise((ready, reject) => {
      const timer = setTimeout(() => reject(new Error("Startup timeout")), 60000);
      timer.unref();
      child.stdout.on("data", chunk => {
        if (!chunk.toString().includes("?")) process.stdout.write(chunk);
        if (/Ready in/.test(chunk.toString())) { clearTimeout(timer); ready(); }
      });
      exited.then(() => reject(new Error("Server exited before readiness.")), reject);
    });
    const { smoke } = await import("./en-local-smoke.mjs");
    await smoke(origin);
  } finally {
    child.kill("SIGTERM");
    await exited;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error("FAIL", error.message); process.exitCode = 1; });
}
