<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# ワタシのトリセツ

性格診断の Web サービス（公開リポジトリ `compass260307-coder/watashi-no-torisetsu`）。Next.js・TypeScript・Tailwind CSS・Supabase。本番は Cloudflare Workers で、`main` に入った変更が自動で本番に出る。

## 正本

- 事業の判断（戦略・優先順位・価格）: 本人の明示の指示と、Soraness の決定。`docs/BUSINESS_CONSTITUTION.md`・`docs/product_spec.md`・`docs/service-overview.md` は古い資料で、根拠にしない。
- 商品・価格: `docs/COMMERCE_CATALOG.md`（経緯もここ）。実装は `src/lib/access-products.ts`・`src/lib/line-plus-products.ts` と Checkout の実装。
- リリースと作業環境: `docs/WORKSPACE_RELEASE_POLICY.md`。チームの始め方: `docs/TEAM_DEVELOPMENT.md`。

## 商品・価格

- 商品・価格・課金形態・trial・クーポン・権利範囲は、本人の明示の事業判断なしに変えない。価格テストやセールも同じ。コピー・導線・デザインは、商品と価格を変えない範囲で改善してよい。
- 変えるときは、カタログ・共通定義・計測バージョンを一緒に更新する。カタログとの一致は CI が強制する。
- 日本語版の完全版（買い切り）の今の請求額は ¥699（通常価格 ¥1,499 − クーポン ¥800）。日本の継続課金は Alice Plus（LINE）だけ。

## Git と安全

- 作業は自分の clone か worktree の作業ブランチで行い、1つのフォルダで同時に書き込むのは1タスクだけ。
- `git add -A` は使わない。パスを指定してステージし、自分のものでない既存の変更は消さない。
- push・`main` への merge・本番への配置・DB の `db push`／`migration repair`・外部サービスへの送信は、本人の明示の了解があるときだけ。
- Supabase の migration は `YYYYMMDDHHMMSS_name.sql` の一意の名前にし、適用済みの履歴を確かめてから足す。
- 秘密の値（`.env.local`、APIキー、トークン）はコミットせず、チャット・ログ・画面の写しにも出さない。`NEXT_PUBLIC_*` に秘密を入れない。
- アプリ（`apps/alice`）の新規開発、RevenueCat の接続、ストア申請は、本人の明示の承認なしに進めない。

## 表記

- 日本語のサービス名は「ワタシのトリセツ」だけ。「OCEAN診断」「ビッグファイブ診断」を名乗らない（理論への言及は可）。韓国語は「앨리스 진단」、英語・インドネシア語は「Alice Personalities」。
- 「Alice」は AI キャラクター名と「Alice Plus」にだけ使い、「アリス」とは書かない。
- 日本語文中の三点リーダーは「...」（切り詰め表示の1文字の「…」は例外）。「分かる」は漢字、「友達」表記（LINE の「友だち追加」は例外）。
- ページタイトルの「｜ワタシのトリセツ」はルートレイアウトの `title.template` に任せる。

## 作り方

- モバイルファースト。ポップな取扱説明書風、温かいオフホワイトとタイプ別の色。
- 性格を欠点として書かず「愛されるクセ」に変える。友達の回答や自由記述を、本人を傷つける形で見せない。
- 計測イベントは、国・流入元・商品・ペイウォールの版を混ぜずに比べられるようにする。
