<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Watashi no Torisetsu

Personality-test web service (public repo `compass260307-coder/watashi-no-torisetsu`). Next.js, TypeScript, Tailwind CSS, Supabase. Production runs on Cloudflare Workers.

This file is the single source of project instructions. `AGENTS.md` is a symlink to it so that Codex reads the same text; edit `CLAUDE.md` only. The Next.js block above is managed by `next dev` (it writes through the `AGENTS.md` link); leave it exactly as the tool wrote it and commit it when it changes.

## Sources of truth

- Business decisions (strategy, priorities, pricing): the owner's explicit instructions and the decisions recorded in Soraness. `docs/BUSINESS_CONSTITUTION.md`, `docs/product_spec.md` and `docs/service-overview.md` are outdated; never cite them as grounds.
- Products and prices: `docs/COMMERCE_CATALOG.md` (including the history). Implementation: `src/lib/access-products.ts`, `src/lib/line-plus-products.ts`, and the Checkout code.
- Workspace and Git rules: `docs/WORKSPACE_RELEASE_POLICY.md`. Its production-release section still describes Vercel; for production releases, environment changes and rollback use `docs/CLOUDFLARE_WORKERS.md` instead.
- Team onboarding: `docs/TEAM_DEVELOPMENT.md`. Where the shared docs are: the index in `README.md`.

## Setup and checks

- Use the Node version in `.nvmrc` and install with `npm ci`.
- `npm run dev:check` checks the local environment; `npm run dev:team` runs that check and starts the dev server.
- Before handing work over, run `npm run lint`, `npm run typecheck`, the `verify:*` scripts that cover what you changed (see `package.json`), and `npm run build`. There is no single `npm test`.
- Check the checkout flow with the development-only previews and Stripe test mode; run `npm run dev:check -- --checkout` first. Never use a live purchase to test.

## Production

- A push to `main` deploys to production through `.github/workflows/cloudflare-deploy.yml` when the repository variable `CF_DEPLOY_ENABLED` is `true`. Pushes that only touch docs or these instruction files are skipped. Treat every merge into `main` as a production change.
- Push, merge into `main`, deploy, run `db push` / `migration repair`, or send anything to external services only with the owner's explicit OK.
- New forward Supabase migrations use unique `YYYYMMDDHHMMSS_name.sql` names (older files do not follow this; leave them). Before adding one, check the applied history and the remote schema, and order schema and app changes so the deployed app keeps working.

## Products and prices

- Never change products, prices, billing types, trials, coupons or entitlements without the owner's explicit business decision. The same applies to price tests and sales. Copy, funnels and design may be improved as long as products and prices stay the same.
- When a change is authorized, update the catalog, the shared definitions and the tracking version together. CI enforces that the code matches the catalog.
- The Japanese full edition (one-time purchase) currently charges JPY 699 (list price JPY 1,499 minus a JPY 800 coupon). The only Japanese subscription product is Alice Plus (LINE).
- Before changing a paywall, check the latest experiment decision in the catalog and in Soraness. Keep retired product keys: existing entitlements, refunds and audit records still depend on them.

## Git and safety

- Work on a task branch in your own clone or worktree. Only one writing task per folder at a time.
- Never use `git add -A`. Stage explicit paths, and never discard existing changes you did not make.
- Never commit secrets (`.env.local`, API keys, tokens). Keep them out of screenshots too, and never put a secret in a `NEXT_PUBLIC_*` variable (those are shipped to the browser).
- This repository is public: keep customer data and owner-only result URLs out of issues and PRs. Use the PR template.
- Do not start new mobile-app work (`apps/alice`), connect RevenueCat, or submit to app stores without the owner's explicit approval.

## Wording (user-facing text)

- The Japanese service name is only 「ワタシのトリセツ」. Never call the product 「OCEAN診断」 or 「ビッグファイブ診断」 (mentioning the Big Five theory is fine). Korean: 「앨리스 진단」. English and Indonesian: "Alice Personalities".
- Use "Alice" only as the AI character's name, in "Alice Plus" and in "Alice Personalities". In text shown to users, never write 「アリス」 (code that accepts it as typed input is fine).
- In Japanese text, write an ellipsis as 「...」 (three half-width periods); the single-character 「…」 is allowed only for truncated names or chat previews. Write 「分かる」 in kanji, and 「友達」 (except LINE's official term 「友だち追加」).
- Leave the page-title suffix 「｜ワタシのトリセツ」 to `title.template` in the root layout; do not hard-code it in pages.

## Product style

- Mobile first. A playful instruction-manual look: warm off-white with per-type colors.
- Describe personality traits as lovable quirks (「愛されるクセ」), never as flaws. Never show friends' answers or free-text input in a way that could hurt the user.
- Tracking events must allow comparisons that keep country, traffic source, product and paywall version separate. Register a new event name in the catalog at the top of `src/lib/track.ts` before using it.

## Keeping this file current

- When the owner corrects something that applies only to this project, add it here as one line in the same task and show the line in the report.
- When a line here turns out to be wrong while you work (a path, a command, a document that moved), fix the line in the same change and say so.
- State and history do not go here; they go in Soraness. Preferences that would apply in any project go in the owner's shared preferences file, not here.
- Last full review against the repository: 2026-12-06. The owner starts a new review by saying 「プロジェクトの決まりを見直して」.
