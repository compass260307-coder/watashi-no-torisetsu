<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Watashi no Torisetsu

Personality-test web service (public repo `compass260307-coder/watashi-no-torisetsu`). Next.js, TypeScript, Tailwind CSS, Supabase. Production runs on Cloudflare Workers; anything merged into `main` deploys to production automatically.

## Sources of truth

- Business decisions (strategy, priorities, pricing): the owner's explicit instructions and the decisions recorded in Soraness. `docs/BUSINESS_CONSTITUTION.md`, `docs/product_spec.md` and `docs/service-overview.md` are outdated; never cite them as grounds.
- Products and prices: `docs/COMMERCE_CATALOG.md` (including the history). Implementation: `src/lib/access-products.ts`, `src/lib/line-plus-products.ts`, and the Checkout code.
- Release and workspace policy: `docs/WORKSPACE_RELEASE_POLICY.md`. Team onboarding: `docs/TEAM_DEVELOPMENT.md`.

## Products and prices

- Never change products, prices, billing types, trials, coupons or entitlements without the owner's explicit business decision. The same applies to price tests and sales. Copy, funnels and design may be improved as long as products and prices stay the same.
- When a change is authorized, update the catalog, the shared definitions and the tracking version together. CI enforces that the code matches the catalog.
- The Japanese full edition (one-time purchase) currently charges JPY 699 (list price JPY 1,499 minus a JPY 800 coupon). The only Japanese subscription product is Alice Plus (LINE).

## Git and safety

- Work on a task branch in your own clone or worktree. Only one writing task per folder at a time.
- Never use `git add -A`. Stage explicit paths, and never discard existing changes you did not make.
- Push, merge into `main`, deploy, run `db push` / `migration repair`, or send anything to external services only with the owner's explicit OK.
- Supabase migrations use unique `YYYYMMDDHHMMSS_name.sql` names. Check the applied history before adding one.
- Never commit secrets (`.env.local`, API keys, tokens) or show them in chat, logs or screenshots. Never put secrets in `NEXT_PUBLIC_*`.
- Do not start new mobile-app work (`apps/alice`), connect RevenueCat, or submit to app stores without the owner's explicit approval.

## Wording (user-facing text)

- The Japanese service name is only 「ワタシのトリセツ」. Never call the product 「OCEAN診断」 or 「ビッグファイブ診断」 (mentioning the Big Five theory is fine). Korean: 「앨리스 진단」. English and Indonesian: "Alice Personalities".
- Use "Alice" only as the AI character's name and in "Alice Plus". Never write 「アリス」.
- In Japanese text, write an ellipsis as 「...」 (three half-width periods); the single-character 「…」 is allowed only for truncated names or chat previews. Write 「分かる」 in kanji, and 「友達」 (except LINE's official term 「友だち追加」).
- Leave the page-title suffix 「｜ワタシのトリセツ」 to `title.template` in the root layout; do not hard-code it in pages.

## Product style

- Mobile first. A playful instruction-manual look: warm off-white with per-type colors.
- Describe personality traits as lovable quirks (「愛されるクセ」), never as flaws. Never show friends' answers or free-text input in a way that could hurt the user.
- Tracking events must allow comparisons that keep country, traffic source, product and paywall version separate.
