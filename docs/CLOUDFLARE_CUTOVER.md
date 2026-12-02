# Cloudflare への切り替え手順

本番のサーバーを Vercel から Cloudflare Workers へ切り替える手順。仕組みは [`CLOUDFLARE_WORKERS.md`](CLOUDFLARE_WORKERS.md)。
切り替えと、その前後の本番への操作は、本人の明示承認を取ってから行う (`AGENTS.md`)。

## 切り替えの方法

ドメインの DNS は Cloudflare にあり、`www` と `watashi-torisetsu.com` の2行が Vercel を指している (CNAME、DNS only)。

- Worker には、この2つのアドレスの通り道 (Route) を先に付けておく (`wrangler.jsonc` の `env.production.routes`)。DNS レコードが DNS only の間は、何も起きない。
- **切り替え = DNS レコードを Proxied (オレンジの雲) にする。** その時点から Cloudflare を通り、Route によって Worker が応答する。
- **戻す = DNS レコードを DNS only (灰色の雲) に戻す。** Vercel が応答する。

2026-11-29 に試験用のアドレスで予行した結果: 切り替えも戻しも、アドレスが引けない瞬間は無く、切り替え後の応答はすべて正常だった。世の中の DNS は最大10分ほど古い行き先を覚えているので、切り替えの前後は Vercel と Cloudflare の両方が動いている必要がある。

使わない方法:

- Custom Domain として直接つなぐ: 既存の CNAME がある名前には付けられない (`code: 100117`)。CNAME を消してから付けると、その間アドレスが引けなくなり、最大30分ほど影響が残りうる。

## 戻すときの値 (2026-11-29 時点の DNS)

| Name | Type | Content | Proxy | TTL |
|---|---|---|---|---|
| `watashi-torisetsu.com` | CNAME | `f3a6c853a06d849a.vercel-dns-017.com` | DNS only | 10 min |
| `www` | CNAME | `f3a6c853a06d849a.vercel-dns-017.com` | DNS only | 10 min |

切り替えではレコードの中身を変えず、Proxy の向きだけを変える。

## 事前の準備 (切り替えの日より前)

1. **常に HTTPS を使う**: Cloudflare のゾーン設定で「Always Use HTTPS」をオンにする。オフのままだと `http://` で来たリクエストがそのまま表示される (Vercel は 308 で `https://` へ送っている)。Proxied のアドレスにだけ効くので、切り替え前にオンにしても本番は変わらない。HSTS (`max-age=63072000`、Vercel が返している値と同じ) は、Worker の入口と `public/_headers` が付けるので、ゾーン側の HSTS 設定は要らない。
2. **main からの自動反映**: main に入った変更が Cloudflare にも出るようにする (`.github/workflows/cloudflare-deploy.yml`)。切り替えた時点でこれが無いと、Cloudflare だけ古い内容のままになる。切り替えの前は `CF_SITE_URL` を workers.dev の URL、`CF_NOINDEX` を `1` にしておき、切り替えの日に `CF_SITE_URL=https://www.watashi-torisetsu.com`、`CF_NOINDEX` を空にする。
3. **本番の設定値**: Vercel の環境変数と、Cloudflare の secret をそろえる。Vercel 側は読み戻せない設定 (Sensitive) なので、追加・変更があった分は Cloudflare にも入れる。切り替えの直前に差分を確認する。

## 切り替えの日

時間帯は利用の少ないときを選び、main への取り込みを半日ほど止める。

1. 設定値の差分を反映する。
2. 本番ドメイン用にビルドして配置する (`--site-url=https://www.watashi-torisetsu.com`、`--noindex` は付けない)。

   ```bash
   npm run cf:build -- --env-file=<本番の公開値のファイル> --site-url=https://www.watashi-torisetsu.com
   npx opennextjs-cloudflare deploy --env production -- --keep-vars
   ```

3. Worker の workers.dev の URL で、主要ページが表示されることを確かめる (この URL からの送信系は Origin チェックで拒否される。表示の確認だけ)。
4. 定期実行を付け替える: `vercel.json` の `crons` を消し、`wrangler.jsonc` の `env.production.triggers.crons` に同じ3本を入れて、両方に反映する。片方だけ先に反映すると、二重に動くか、どちらでも動かない時間ができる。
5. **DNS の `www` の行を Proxied にする。** 続けて `watashi-torisetsu.com` の行も Proxied にする。
6. 確かめる。
   - 主要ページ、診断の送信、決済画面の表示 (`npx wrangler tail watashi-no-torisetsu` でエラーが出ていないこと)
   - `http://` と、www なしのアドレスが `https://www.` へ転送されること
   - Stripe の管理画面で、通知 (webhook) が成功していること
   - LINE 連携の応答
   - Cloudflare の Cron Events に、定期実行の成功が残ること
   - 実際の購入が完了し、権利が付くこと
7. 落ち着いたら、`wrangler.jsonc` の `env.production.workers_dev` を `false` にして配置し直す。

2026-11-30 に実施した。13:03 に定期実行を移し、13:28 までに `www` と `watashi-torisetsu.com` を Proxied にした。同日、処理を東京で動かす設定 (`placement.region`) を足し、workers.dev の URL を閉じた。

## 戻すとき

1. DNS の `www` と `watashi-torisetsu.com` の行を DNS only に戻す。
2. 定期実行を Vercel 側に戻す (手順4の逆)。
3. 原因を調べる間、Cloudflare 側の Worker はそのままでよい (DNS only の間は利用者に届かない)。

## 切り替えのあと

- Vercel は解約するまで残す (戻す先として)。2026-12-02 に、main からの Vercel への自動反映を止めた (`vercel.json` の `git.deploymentEnabled: false`)。
  以後 Vercel の本番は止めた時点の版のままなので、DNS を DNS only に戻すと古い版が出る。ふだんの戻し方は `npx wrangler rollback` ([`CLOUDFLARE_WORKERS.md`](CLOUDFLARE_WORKERS.md) の「5. 戻し方」)。
- 欠けた JS の確認: `src/proxy.ts` は同じアドレスへ HEAD で確かめるが、Route 経由の Worker から同じゾーンへの `fetch` は DNS レコードの先 (Vercel) へ行く。Cloudflare では存在する静的ファイルが Worker を通らずに返るので、`cloudflare/worker.mjs` が `/_next/static/chunks/*.js` の GET を受けた時点で「欠けている」とみなし、Vercel に問い合わせずに同じ中身を返すようにした (2026-11-30)。
- 新しい環境変数を足すときは、Cloudflare の secret にも足す (`npx wrangler secret put <名前> --env production`)。`NEXT_PUBLIC_` で始まる値は、ビルド用の公開値にも足す。
