# Cloudflare Workers で動かす

本番は 2026-11-30 から Cloudflare Workers で動いている (切り替えの経緯と戻し方は [`CLOUDFLARE_CUTOVER.md`](CLOUDFLARE_CUTOVER.md))。
Vercel は、解約するまで戻す先として残している。このページは、Cloudflare Workers で動かすための仕組みと運用の決まり。
Cloudflare 向けの処理は `DEPLOY_TARGET=cloudflare` を付けてビルドしたときだけ有効になり、Vercel のビルドと動きは変わらない。

## 外部サービスから分離した画面検査

`npm run verify:cf:isolated` を実行する。英語版と4言語の診断操作を同じローカルWorkerで検査する。事前にポート3447を空け、Chromeと、ロックファイルに対応するnpmキャッシュを用意する。ビルド時に既存のNext.jsフォント取得処理が動くため、端末全体のオフライン動作を保証するものではない。

- 一時ディレクトリにソースをコピーし、既存のビルド、環境ファイル、認証情報を引き継がずにビルドする。SupabaseのURLは `https://supabase.invalid` に固定し、計測を停止する。本番向け成果物は使わない。Next.jsの公開変数はビルド時に埋め込まれるため、起動時に上書きしても接続先を変更できない。
- Wranglerは梱包のみ行う。ローカルのMiniflareに本番のメール、キュー、ストレージを接続しない。Workerの外向きfetchは検査用の遮断確認と日韓の架空招待照会だけにローカル応答を返す。それ以外は拒否して検査を失敗させる。ブラウザーはローカルのGETだけを通し、API応答を模擬する。
- `Worker isolation` の `blocked` は想定外の通信を拒否した回数。0件であることを確認する。失敗は端末に表示され、終了コードは0以外になる。中断はCtrl+C。通常終了時にはWorkerを停止して一時コピーを削除する。
- 本番URLでの検索向け情報、実際の認証・保存・決済・配信は検査範囲外。開発DBへの接続検査は [開発環境の手順](TEAM_ENVIRONMENT.md) を使う。

## 運用ルール

2026-12-02 に決めた、本番 (`env.production`、Worker 名 `watashi-no-torisetsu`) の運用の決まり。

### 1. 反映

- main に入った変更は、GitHub Actions (`.github/workflows/cloudflare-deploy.yml`) が本番の Worker に自動で配置する。main へのマージは、本番への反映として扱う。
- `wrangler.jsonc` の `env.production` (routes・triggers・placement・束縛・observability など) を変える PR は、本人の了解を取ってからマージする。
- 手元から `--env production` で配置しない。障害の対応で本人の了解を取ったときだけ例外にする。

### 2. 秘密の値 (鍵)

- 新しい秘密の値は、本人が Cloudflare の secret に入れる (`npx wrangler secret put <名前> --env production` の対話入力)。
- 値を会話・ログ・リポジトリ・クリップボードに通さない。
- `NEXT_PUBLIC_` で始まる値は、GitHub の Variables の `CF_PUBLIC_ENV` にも足す (ビルドに埋め込まれる)。
- Vercel への自動反映は止めてある (2026-12-02) ので、Vercel の環境変数には入れなくてよい。

### 3. 処理の記録

- 障害の原因は、まず Workers Logs ([処理の記録](#処理の記録-workers-logs)) で読む。DB の記録からの推測だけで直さない。
- `console` に、メールアドレスなど個人を特定できる値を出さない。

### 4. 費用

- 週1回、`/internal/numbers/daily` のサーバー費と、Cloudflare のダッシュボードの請求 (Billing) と Observability の使用量を見る。
- Workers Paid に込みの枠: リクエスト月1,000万 (超えた分は100万あたり0.30ドル)、CPU 時間月3,000万ミリ秒、ログの取り込み月50GB、メール送信月3,000通 (超えた分は1,000通0.35ドル)。
  枠を大きく超えるペースになったら、本人に知らせる。

### 5. 戻し方

- 新しい配置で不具合が出たとき: 本人の了解を取って、直前の版に戻す。

  ```bash
  npx wrangler deployments list --env production   # 戻す先の版の ID を確かめる
  npx wrangler rollback <版の ID> --env production -m "<戻す理由>"
  ```

  戻したあと、main で原因の変更を revert する。main に残したままだと、次の自動反映で同じ内容がまた出る。
- Cloudflare 自体が使えないとき (Vercel を解約するまで): DNS の `www` と `watashi-torisetsu.com` を DNS only に戻し、定期実行を `vercel.json` に戻す
  ([`CLOUDFLARE_CUTOVER.md`](CLOUDFLARE_CUTOVER.md) の「戻すとき」)。Vercel への自動反映は 2026-12-02 に止めたので、出るのはそのときの版。

### 6. Workers で気をつけること

- 応答を返したあとの処理 (`after()` / `waitUntil`) は、30秒で打ち切られる。それより長くかかる処理は、処理待ちの列 (Queues) で動かす
  (結果アップグレードの生成で実際に起きた。`src/lib/result-upgrade-dispatch.cloudflare.ts`)。
- Node.js の https で通信する部品は、Workers では応答しないまま止まる。fetch で通信する部品を使う ([注意点](#注意点))。
- Worker から自分のドメイン (`www.watashi-torisetsu.com`) への `fetch` は、Worker を通らず DNS の先 (今は Vercel) へ行く。Vercel を解約すると失敗する。
  静的ファイルは `ASSETS` 束縛から読み (`src/lib/site-static-fetch.cloudflare.ts`)、自分の API は関数を直接呼ぶ。
- 定期実行は、`wrangler.jsonc` の `triggers.crons` と `cloudflare/worker.mjs` の `CRON_PATHS` を対にして直す ([定期実行](#定期実行))。

## 仕組み

- アダプターは [`@opennextjs/cloudflare`](https://opennext.js.org/cloudflare)。設定は `open-next.config.ts` と `wrangler.jsonc`。
- Worker の入口は `cloudflare/worker.mjs`。アダプターが生成した処理を包み、ページ本体の保存期間の指定と定期実行を補う。
- 基盤に依存する処理は「Vercel 用」と「Cloudflare 用 (`*.cloudflare.ts`)」の2ファイルに分け、`next.config.ts` の `turbopack.resolveAlias` で Cloudflare 向けビルドのときだけ差し替える。

| 処理 | Vercel 用 | Cloudflare 用 |
|---|---|---|
| PDF 用ブラウザの起動 | `src/lib/pdf-browser.ts` (同梱の Chromium) | `src/lib/pdf-browser.cloudflare.ts` (browser binding `BROWSER`) |
| 接続元の国 | `src/lib/request-country.ts` (`x-vercel-ip-country`) | `src/lib/request-country.cloudflare.ts` (`cf.country`) |
| 回数制限に使う接続元のアドレス | `src/lib/request-client-address.ts` (従来どおり `x-forwarded-for`) | `src/lib/request-client-address.cloudflare.ts` (`cf-connecting-ip`) |
| Stripe との通信 | `src/lib/stripe-http-client.ts` (SDK の既定 = Node.js の https) | `src/lib/stripe-http-client.cloudflare.ts` (fetch) |
| LINE 用画像の変換 | `src/lib/line-upgrade-image-render.ts` (sharp) | `src/lib/line-upgrade-image-render.cloudflare.ts` (images binding `IMAGES`) |
| 自己診断レポートの小説 PDF | `src/lib/self-report-story-pdf.ts` (同梱ファイル) | `src/lib/self-report-story-pdf.cloudflare.ts` (R2 binding `PRIVATE_FILES`) |
| 特典の壁紙・アイコンの画像 | `src/lib/wallpaper-gift-file.ts` (ローカルの `private/wallpaper-gift/`。git には入れない) | `src/lib/wallpaper-gift-file.cloudflare.ts` (R2 binding `PRIVATE_FILES` の `wallpaper-gift/`) |

処理を足すときは、Vercel 用のファイルと同じ関数を Cloudflare 用にも用意し、`next.config.ts` の対応表に1行足す。

## ビルドと配置

```bash
# 確認用の環境 (wrangler.jsonc のいちばん上の階層)
npm run cf:build -- --site-url=<確認用の URL> --noindex
npx opennextjs-cloudflare deploy
```

本番の設定でビルドするときは `--env-file=<本番の値を書いたファイル>` を付ける。リポジトリ内の `.env.local` (開発用) の値が混ざらない。

- `opennextjs-cloudflare build` を直接実行しない。`.env.local` の中身が成果物に書き出され、秘密の値が Worker のプログラム本体に入る。`npm run cf:build` (`scripts/cloudflare-build.mjs`) は `.env` 系のファイルを退避してビルドし、成果物に秘密の値が残っていないことを検査する。
- 秘密の値は Cloudflare 側に secret として登録する (`npx wrangler secret bulk <ファイル>`、または配置時の `-- --secrets-file <ファイル>`)。登録に使ったファイルは残さない。
- `NEXT_PUBLIC_` で始まる値はビルド時に埋め込まれる。`NEXT_PUBLIC_SITE_URL` は、状態を変える API の Origin チェック (`src/lib/origin-check.ts`) にも使うので、配置先の URL と一致させる。
- 本番 (`env.production`) の配置と、ドメインの向き先の切り替えは、本人の明示承認が要る (`AGENTS.md`)。切り替えと戻し方の手順は [`CLOUDFLARE_CUTOVER.md`](CLOUDFLARE_CUTOVER.md)。
- `routes` (または custom domain) を付けて配置すると、workers.dev の URL は既定で無効になる。使い続けるときは `workers_dev: true` を明示する。

## main からの自動反映

`.github/workflows/cloudflare-deploy.yml` が、main への push のたびに本番用の Worker (`env.production`) をビルドして配置する。GitHub の Variables の `CF_DEPLOY_ENABLED` が `true` のときだけ動く。

- 配置に使う Cloudflare の API トークンは、GitHub の Secrets の `CLOUDFLARE_API_TOKEN`。
- ビルドに埋め込む公開値 (`NEXT_PUBLIC_` で始まるもの) は、Variables の `CF_PUBLIC_ENV` に `KEY=VALUE` 形式で並べる。値を足す・変えるときはここも更新する。秘密の値は入れない。
- 実行時の秘密の値は Cloudflare 側の secret にあり、このワークフローでは扱わない (`--keep-vars` で、配置のたびに消えないようにしている)。
- Vercel と違い、プルリクエストごとの確認用の環境は作らない。
- `docs/` などの文書だけの変更では動かない (`paths-ignore`)。

プルリクエストでは、`.github/workflows/cloudflare-build.yml` (チェック名 `cloudflare-build`) が同じビルドを配置なしで通す。
ビルドの中で、商品・価格の固定 (`verify:commerce`) と購入の計測 (`verify:conversions`) の検査も走る。
Vercel のビルド (チェック名 `Vercel`) に代わる、マージ前の確認。

## 定期実行

定期実行は Cloudflare の Cron Triggers で動く (Vercel の `vercel.json` の `crons` は、切り替えのときに消した)。`wrangler.jsonc` の `env.production.triggers.crons` (UTC) と `cloudflare/worker.mjs` の `CRON_PATHS` を対にして管理する。時刻や入口を変える・足すときは、2か所をそろえて直す。確認用の環境では定期実行を動かさない。

Vercel へ戻すときは、`vercel.json` に `crons` を戻し、`triggers.crons` を空にする (両方で動くと二重実行になる)。

手元での確認:

```bash
npx opennextjs-cloudflare preview --port 8799
curl "http://localhost:8799/cdn-cgi/local/scheduled?cron=0+*+*+*+*&format=json"
```

## 小説 PDF の置き場

日本語版の自己診断レポート (`private/self-report-stories/` の PDF) は、Cloudflare では非公開の R2 バケット `watashi-private-files` の `self-report-stories/<ファイル名>` から読む。PDF を差し替えるときは、リポジトリのファイルと R2 の両方を更新する。

```bash
npx wrangler r2 object put "watashi-private-files/self-report-stories/<ファイル名>" \
  --file "private/self-report-stories/<ファイル名>" --content-type application/pdf --remote
```

## メールの送信

メールは `src/lib/email.ts` から `@/lib/email-transport` を通して送る。Cloudflare 向けビルド (本番) では
`email-transport.cloudflare.ts` に差し替わり、Cloudflare Email Sending (`wrangler.jsonc` の `send_email` 束縛 `EMAIL`) で送る。
Vercel 向けのビルドと手元の開発 (`email-transport.ts`) は Resend のまま。

- 2026-11-30 から Cloudflare で送り、2026-12-02 に Resend をやめた。送れなかったときの Resend への送り直しはしない
  (失敗は Workers Logs に `[email] cloudflare send failed` として残る)
- 送信元は `RESEND_FROM_EMAIL` (`mail.watashi-torisetsu.com` のアドレス、名前は Resend の頃のまま)。Cloudflare で送るには、
  このドメインを Cloudflare の Email Sending に登録しておく (DNS に `cf-bounce.mail` の MX・SPF と DKIM が足される)
- 料金: Workers Paid に月 3,000 通込み、超えた分は 1,000 通 0.35 ドル。宛先の制限は無い (送信元ドメインの登録が要る)。
  Email Sending は Beta (2026-11-30 時点)
- 送れた数・届かなかった数は、Cloudflare の GraphQL Analytics API の `emailSendingAdaptiveGroups` (アカウント単位) で読める

## 処理の記録 (Workers Logs)

本番 (`env.production`) は Workers Logs をオンにしている。リクエスト・定期実行・処理待ちの列の1回ごとの記録と、
`console.log` / `console.error` の出力が、ダッシュボードの Workers & Pages > `watashi-no-torisetsu` > Observability に7日残る。

- 定期実行が失敗したとき (Cron Events に `scriptThrewException` など) や、メールの送り直し (`[email] cloudflare send failed`) は、ここで原因の文を読む。
- 料金は 2026-12-01 から Cloudflare Observability の容量課金。Workers Paid は月 50GB の取り込みと 10GB-月の保存が込みで、
  超えた分は取り込み 1GB 0.25 ドル・保存 1GB-月 0.10 ドル (Traces など、ほかの記録と枠を共有)。
- `head_sampling_rate` は記録するリクエストの割合 (0〜1)。今は `0.5` (半分)。2026-12-02 に全部 (`1`) を記録したら、
  約3時間で 0.38GB (月 70GB 前後のペース) だったので、込みの 50GB に収まるよう半分にした。
  取り込みの量は、ダッシュボードの Observability > Usage で見る。
- 記録するかどうかは1回の処理ごとに決まるので、まれな失敗 (1日1回の定期実行など) は半分の確率で記録に残らない。
  定期実行の成否そのものは、記録とは別に Cron Events と GraphQL Analytics API の `workersInvocationsScheduled` で必ず分かる。
- メールアドレスなど、個人を特定できる値を `console` に出さない (記録として7日残り、ダッシュボードを見られる人には読める)。
  リクエストの記録には URL が入る。トークンの部分は多くが `REDACTED` と伏せて表示されるが、伏せられないもの
  (2026-12-02 に `/tako/<トークン>?from=nav` で確認) もある。記録にはトークン入りの URL が残ると考え、
  ダッシュボードに入れる人を増やすときは、このことを踏まえる。

## 注意点

- 依存パッケージに「Node.js 用」と「Workers 用」の2種類のビルドがあるとき、このビルドには Node.js 用が組み込まれる。Node.js の https で通信する部品は、Workers では応答を返さないまま止まる (Stripe SDK で実際に起きた)。外部と通信するパッケージを足すときは、fetch で通信することを確かめる。

- 事前生成したページは静的ファイル置き場から読む (`staticAssetsIncrementalCache`)。時間や操作による再生成 (ISR / `revalidate`) を使い始めるときは、書き込みできる保存先 (R2) に替える。
- `public/_headers` は Workers の静的ファイル用の設定。`next.config.ts` の `headers()` は、Workers では静的ファイルに効かない。
- `src/proxy.ts` (Node.js の proxy) は、アダプター側の扱いが「実験的」。アダプターを更新するときは、韓国語の特商法ページへの転送と、欠けた JS の復旧が動くことを確かめる。
- Worker の入口 (`cloudflare/worker.mjs`) は、Vercel のビルドの型検査に入らないよう `.mjs` にしている。
