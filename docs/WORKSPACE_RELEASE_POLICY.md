# Workspace Backup and Release Policy

この文書は、チームで共有する開発手順と各自の作業環境、Git整理、バックアップ、DB migration、本番リリースに関する運用ルールの正本です。事故を避け、変更を機能単位で検証・復元できる状態に保つことを目的とします。

## 1. 正式な作業環境

- 各メンバーが、正規リポジトリ `compass260307-coder/watashi-no-torisetsu` から自分専用のcloneまたはworktreeを作成します。Macでの推奨配置は `~/Developer/watashi-no-torisetsu` です。
- 既存のMac mini作業フォルダは継続利用できます。全員が同じ絶対パスを使う必要はありません。
- 外付けSSD(WATASHI-SSD)と旧Desktop版はバックアップ専用です。参照はできますが、編集、ビルド、Git書き込み操作の対象にしません。
- 作業開始時に `pwd`、`git rev-parse --show-toplevel`、`git remote get-url origin`、`git status --short --branch` を確認します。
- 既存フォルダを合意なく移動・改名しません。SSDへのバックアップ書き込み中はSSDを取り外しません。
- 初回参加と日常の作業手順は [`TEAM_DEVELOPMENT.md`](TEAM_DEVELOPMENT.md) に従います。

## 2. 同時作業

- 1つの作業フォルダに対する書き込み担当は一度に1タスクです。
- メンバー間、またはCodexとClaude Codeで同時に実装する場合、専用のclone/worktreeと別ブランチを使います。同じフォルダでAIを同時に編集させません。
- 同一PCの開発サーバーには別ポートを使い、`NEXT_PUBLIC_SITE_URL`と決済の戻り先も合わせます。
- 同じ作業フォルダで依存関係の更新やビルドを重ねません。worktree間で共有されるGit管理情報の操作は調整して実行します。
- 共有開発DBのschema変更・データ初期化は担当を決め、他メンバーへの影響を確認します。各自のテストデータを識別できるようにします。
- 引き継ぎ前に実行中プロセス、ステージ状態、差分、検証結果を記録します。

## 3. Git運用

- `git add -A` は使用しません。対象ファイルを明示して追加するか、`git add -p`などで必要なハンクだけを部分ステージします。
- 自分が作成したと確認できない既存変更を、破棄、上書き、巻き戻し、削除しません。
- コミット前後に `git status` を確認し、コミット前には `git diff --cached --check` も実行します。
- コミットは、レビュー、検証、取り消しができる機能単位に分けます。
- `git push` は、ユーザーから明示的な許可がある場合だけ実行します。
- プルリクエストを作ると、本番と同じ Cloudflare 向けのビルド (`cloudflare-build`) が走ります。`main`へのマージは本番への配置につながるため、pushを単なるバックアップ操作として扱いません。

## 4. 変更の検証

- コードを変更する前に、ルートの [`AGENTS.md`](../AGENTS.md) と `node_modules/next/dist/docs/` にあるインストール済みNext.jsの関連ローカル資料を確認します。
- コード変更では原則として、対象ESLint、ルートTypeScript、Next.js本番buildを実行します。
- 大きなコミットや混在した作業ツリーから切り出すコミットでは、親HEADへ対象差分だけを適用した隔離環境でもTypeScriptと本番buildを実行します。
- 画像は参照パス、大文字・小文字、形式、デコード、寸法、容量を検証します。
- PDFはファイル数、slug、破損、配信Functionへの同梱、ignore判定を検証します。
- migrationは命名、依存順、制約、RLS、関数権限、既存schemaとの整合性を静的に検証します。
- 実行できなかった検証や既知の失敗は、成功扱いにせず終了報告へ記録します。

## 5. ファイル分類とignore

変更を次の区分に分け、コミットへ混在させません。

- ソースコード: アプリ、API、ライブラリ、migration、運用に必要なスクリプトと文書。
- 本番アセット: 実行時にコードから参照され、形式・内容を検証済みの画像やPDF。
- ローカル生成物: `.next/`、キャッシュ、一時出力、プレビュー生成物など。
- 検討資料: UI案、旧設計書、比較画像、試作品、採用前の素材。
- 秘密情報: 環境ファイル、APIキー、トークン、秘密鍵、個人情報を含むローカル資料。

`.codex_tmp/`、`supabase/.temp/`、`node_modules/`、`.next/`はコミットしません。未使用アセットや検討用アセットを本番コミットへ混ぜません。

`private/`は本番の配置物に含めません。自己レポートPDF 32件 (`private/self-report-stories/*-vertical-story.pdf`) は、本番では非公開の R2 バケット `watashi-private-files` から読みます。PDFを差し替えるときは、リポジトリのファイルと R2 の両方を更新します (手順は [`CLOUDFLARE_WORKERS.md`](CLOUDFLARE_WORKERS.md))。

## 6. 秘密情報

- `.env.local`、APIキー、アクセストークン、service-roleキーなどの秘密情報をGitへコミットしません。
- 秘密値をチャット、ログ、スクリーンショット、コミットメッセージ、検証記録へ表示しません。確認時は変数名の有無だけを扱います。
- 本番の秘密の値は Cloudflare の secret に入れます (`npx wrangler secret put <名前> --env production` の対話入力)。公開値は GitHub の Variables で管理します。
- 開発環境へ本番の資格情報を流用しません。開発には用途を限定したテスト用資格情報を使います。
- `NEXT_PUBLIC_`で始まる変数はクライアントへ公開されます。秘密値を入れません。
- Expoのpublic configやbundleにも、service-roleキー、AIキー、その他の秘密値が含まれないことを確認します。

## 7. DB migration

- Supabase CLIが認識する `YYYYMMDDHHMMSS_name.sql` 形式を使用します。
- timestampを含むmigration番号を重複させません。作成前にローカルとremoteの履歴を確認します。
- 操作前に、適用済みmigration履歴とremote schemaの両方を確認します。ファイルの存在だけで適用状態を判断しません。
- 古いpolicy migrationを後から適用して、最新の許可集合やセキュリティpolicyを過去の状態へ戻さないよう、依存順と最終状態を確認します。
- migrationはstagingまたは同等の隔離環境で検証してからProductionへ適用します。
- DBとアプリの互換性を維持できる順序で、schema追加、アプリ配布、後処理を計画します。
- `supabase db push`や`supabase migration repair`は、明示的な許可なしに実行しません。

## 8. 本番リリース (Cloudflare Workers)

- 本番は Cloudflare Workers です。`main`へのマージで GitHub Actions の `cloudflare-deploy` が自動で配置します。`docs/**`、`README.md`、`AGENTS.md`、`CLAUDE.md`だけの変更では配置しません。
- Productionのソースは、リモート`main`に存在するコミットだけとします。ローカルにしか存在しないコミットや未コミット差分を手元から直接配置しません。
- プルリクエストでは `cloudflare-build` (本番と同じビルド)、`commerce-catalog`、`Purchase Conversion Delivery Guard`、`offline-tests` を通してからマージします。
- 商品・価格は [`COMMERCE_CATALOG.md`](COMMERCE_CATALOG.md) を正とします。`npm run verify:commerce`とGitHubの`commerce-catalog`チェックを通過しない変更はProductionへ進めません。
- migrationとアプリは、DBとの前方・後方互換性を保つ適用順にします。必要なschemaより先に、それを必須とするアプリを公開しません。
- `main`へのマージ (＝本番配置)、rollbackは、対象と影響を確認し、明示的な許可がある場合だけ実行します。
- 戻すときは `npx wrangler deployments list --env production` で直前の正常な版を確かめ、`npx wrangler rollback <版の ID> --env production` で戻し、同じ内容を`main`でも revert して次の配置で逆戻りしないようにします。
- 本番反映後は、GitHub Actions の `cloudflare-deploy` の成功と対象コミットを確認し、`/legal/commerce`の完全版の表示価格が [`COMMERCE_CATALOG.md`](COMMERCE_CATALOG.md) と一致することを独自ドメインから確かめます。

## 9. バックアップ

- 大規模変更、push、migration適用、本番配置の前にバックアップを作成します。
- Git Bundleは各自のMac本体の `~/Documents/WATASHI_BACKUPS/` に保存します。
- ファイル名には日付、ブランチ名、現在HEADの短縮SHAを含め、既存ファイルを上書きしません。
- `git bundle create`後に `git bundle verify`を実行し、現在HEADがbundle内に存在することを確認します。
- bundleのSHA-256チェックサムとファイル容量を記録します。
- Git Bundleが保存するのはGitにコミット済みの履歴と指定refです。未コミット変更と未追跡ファイルは含まれません。
- 重要な未コミット素材がある場合は、Git Bundleとは別の安全な保存先へバックアップします。その際も秘密情報の取扱いと既存ファイルの上書き防止を徹底します。

## 10. 作業終了条件

作業完了時は、次をすべて確認して報告します。

- 意図しないステージがなく、コミット完了後のステージが空であること。
- 実行した検証、その結果、実行できなかった検証が記録されていること。
- 未解消事項、残存する変更、未追跡ファイル、次の安全な手順が明示されていること。
- `git push`、DB適用、外部サービスへの送信、本番配置を実施したか、していないかが明記されていること。
