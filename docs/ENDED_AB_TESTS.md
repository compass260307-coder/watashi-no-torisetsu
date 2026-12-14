# 終了したA/Bテスト

再集計では本番で出し分けていた期間に絞り、各節の版と識別子から SHA-256 の先頭バイトの偶奇で群を再現する。出し分けのコードは2026-12-09に削除した。

## top-cta-label

- 版は `ja_top_cta_label_v1_20261207`。期間は2026-12-07 13:55 JSTから全員 `a` の本番反映まで。
- 対象は日本語トップ（/）のヒーローのボタン。従来の `a` は「無料で診断をはじめる →」、`b` は「テストを受ける →」を表示した。韓国語・英語・インドネシア語は対象外。
- 群は端末ごとに `Math.random()` で半々に決め、localStorage（`torisetsu_top_cta_test`）に版と一緒に保存した。ハッシュでは再現できないので、`top_viewed`・`top_cta_clicked` の metadata `cta_test`・`cta_group` で分ける。
- 訪問（session_id）単位で、最初の `top_viewed` より後に `diagnosis_started`・`diagnosis_completed` があった割合を比べた。両群が付いた訪問は除外した。
- 丸1日の3日分（2026-12-08〜12-10 JST、`b` 15,099訪問・`a` 15,289訪問）で、診断を始めた割合は `b` 69.24%・`a` 67.77%（差 +1.48pt、95%幅 +0.43〜+2.52pt、p=0.006）、診断を終えた割合は 47.90%・46.59%（差 +1.31pt、95%幅 +0.19〜+2.44pt、p=0.022）。日ごとの終えた割合の差は 12/8 +2.23pt、12/9 −0.72pt、12/10 +2.28pt。
- 2026-12-11の本人判断で全員を `a`（従来の文言）にし、出し分けのコードを削除した。
- 2026-12-14の本人判断で、上の結果（`b` が診断を始めた・終えた割合とも有意に上回った）に合わせて、全員を `b`（「テストを受ける →」）に変えた。出し分けはせず、文言だけを替えた。

## header-friend-invite

- 版は `ja_header_friend_invite_v1_20261206`。期間は2026-12-06 19:47 JSTから全員 `link` の本番反映まで。
- 対象は日本語の自己診断結果ページを本人が開いた人のうち、招待コードがあり、友達の回答が0人の人。従来の `link` は上部バーの友達診断ボタンで本人の友達診断ページへ移動し、`invite` はその場で招待カードを開いた。
- ``sha256(`${VERSION}:${ownerToken}`)`` の先頭バイトが奇数なら `invite`、偶数なら `link`。owner_token がないときや計算できないときは `link`。
- テスト固有のイベント名は追加せず、招待カードの `tako_invite_ui_shown`・`friend_invite_clicked` に `me_sticky_header` を付けた。群は owner_token から再計算し、診断後24時間以内に友達の回答が1人以上届いた割合と、自己診断側の完全版購入率を人単位で比較した。
- 2026-12-06 19:47〜2026-12-10 11:47 JSTに診断した日本語の人（invite 9,412人、link 9,352人）で、診断から24時間が過ぎた人の24時間以内の友達の回答1人以上は `invite` 6.68%（455 ÷ 6,814人）、`link` 6.61%（447 ÷ 6,762人）、差 +0.07pt（95%幅 −0.77〜+0.90pt、p=0.88）。完全版購入は 0.62%（58人）と 0.60%（56人）、p=0.88。差が見えないため、2026-12-10の本人判断で全員を `link` に戻し、出し分けのコードを削除した。

## bigdata-lock

- 版は `ja_bigdata_lock_v1_20261206`。期間は2026-12-06 19:17 JSTから2026-12-07の終了反映まで。
- 対象は日本語の自己診断結果ページを本人が開いた、完全版の未購入者。従来の `hide` は「114万人の中のあなた」を表示せず、`show` は冒頭を表示して続きは鍵のカードで案内した。
- ``sha256(`${VERSION}:${ownerToken}`)`` の先頭バイトが奇数なら `show`、偶数なら `hide`。owner_token がないときや計算できないときは `hide`。
- テスト固有のイベントや metadata は追加せず、既存の入口 `bigdata_lock_card` から宝箱を開けた人と、自己診断側の `full_access` 購入率を人単位で比較した。
- 2026-12-06 19:17〜2026-12-07 21:58 JSTに診断した人の自己診断側の完全版購入率は `show` 0.60%（16 ÷ 2,648人）、`hide` 0.31%（8 ÷ 2,591人）。p=0.11 で偶然の範囲だが `show` が上向きだったため、2026-12-07の本人判断で全員を `show` にした。

## full-access-reveal

- 版は `ja_full_access_reveal_roulette_v1_20261205`。期間は2026-12-05 19:49 JSTから2026-12-06の本人判断を本番に反映する時点まで。
- 対象は日本語Webの完全版で ¥800 OFF クーポンを渡す場面。従来の `treasure` は宝箱を開け、`roulette` は特典ルーレットを回す。ルーレットは全員が大当たりに止まることを回す前に伝えた。
- ``sha256(`${VERSION}:${ownerToken}`)`` の先頭バイトが奇数なら `roulette`、偶数なら `treasure`。本人を特定できないときや計算できないときは `treasure`。自己診断結果ページと友達診断ページで同じ人は同じ群。
- `paywall_viewed`（`placement=modal`）と `paywall_plan_viewed`（`placement=treasure`）の metadata `treasure_reveal` に実際に表示した演出を記録した。宝箱を開けた人とルーレットを回した人（`step=chest_opened`、`page=me` または `tako`）を owner_token で分け、決済画面に進んだ率と完全版購入率を人単位で比較する設計だった。
- クーポンの額を比べるため、2026-12-06の本人判断の反映後は全員を `roulette` にした。演出の比較結果は [商品・価格カタログ](COMMERCE_CATALOG.md) に記録されている。

## result-upgrade-reveal

- 版は `ja_result_upgrade_reveal_roulette_v1_20261203`。期間は2026-12-04 0:53 JSTから2026-12-05の終了反映まで。
- 対象は日本語Webの結果アップグレード（¥899）の7問に答えた人。結果ページ・運命の設計図・タロットが入口で、LINE・韓国語は対象外。従来の `treasure` は宝箱で ¥499 OFF クーポンを渡し、`roulette` は特典ルーレットで同額を渡した。
- ``sha256(`${VERSION}:${ユーザーID}`)`` の先頭バイトが奇数なら `roulette`、偶数なら `treasure`。ユーザーIDがないときは `treasure`。
- テスト固有のイベントや metadata は追加せず、ユーザーIDから群を再計算した。
- 本番反映後に完全版を買った人のうち ¥899 の結果アップグレードを買った人は `roulette` 5/21、`treasure` 1/22（2026-12-05 17:12 JST時点）。差は偶然の範囲を出きっていないが、ルーレットが上回ったため、2026-12-05の本人判断で全員を `roulette` にした。
- 2026-12-09の本人判断で、版 `ja_result_upgrade_reveal_roulette_v2_20261209` として半々の出し分けを再開した（`src/lib/result-upgrade-reveal-test.ts`、[商品・価格カタログ](COMMERCE_CATALOG.md)）。v1 と v2 は群を作り直しているので分けて集計する。
- v2 の期間は2026-12-09 12:37 JSTから全員宝箱の本番反映まで。2026-12-10 7:56 JST時点で、¥699で完全版を買った人のうち ¥899 を買った人は `treasure` 4/21、`roulette` 0/16（p=0.12）。v1 とは逆向きで、どちらも偶然の範囲を出ていないが、2026-12-10の本人判断で全員を `treasure` にした。

## friend-after-slides

- v1 は `ja_friend_after_slides_v1_20261202`（2026-12-02 16:20〜2026-12-03）。v2 は `ja_friend_after_slides_v2_20261203`（2026-12-03〜2026-12-04）。
- 対象は日本語版の友達診断で30問に答え終えた人。従来の `classic` は保存後すぐ完了画面へ進む。スライド3枚・11.5秒の `slides` は、v1 では自動で完了画面に進み、v2 では最後に「自分も診断する」「理解度の結果を見る」のボタンを表示した。
- ``sha256(`${VERSION}:${招待コード}`)`` の先頭バイトが奇数なら `slides`、偶数なら `classic`。招待コードがないときは `classic`。版ごとに割り当て直したため、v1 と v2 は `after_test` で分けて集計する。
- 日本語版の `friend_answer_completed` に `after_test`（版）と `after_group` を記録した。v2 は3枚のあとにボタンが出たとき `friend_after_slides_finished` を `/api/event` 経由で1回送り、「自分も診断する」の押下は `friend_to_diagnosis_clicked` の `metadata.source=after_slides` で記録した。終了後も `after_test` は v2 の版、`after_group` は `slides` として送る。
- v1 では自分も診断を始める割合は従来と変わらなかった。v2 では `slides` 47.1%、`classic` 35.2%だったため、2026-12-04の本人判断で日本語版の全員にスライドを出すことにした。

## self-lock-cta

- 版は `ja_self_lock_cta_v1_20261201`。期間は2026-12-01〜2026-12-04。
- 対象は日本語の自己診断結果ページを本人が開いた、完全版の未購入者。従来の `lock` は「今すぐロックを解除」「今すぐアクセス」、上部バーは「すべての結果のロックを解除」。折衷型の `unlock` は鍵のマークと説明をそのままに、「特典でロックを解除できます」「特典を受け取ってアクセス」に変え、上部バーをプレゼントの箱と「特典を受け取る」にした。押した先の演出は両群で同じ。
- ``sha256(`${VERSION}:${ユーザーID}`)`` の先頭バイトが奇数なら `unlock`、偶数なら `lock`。
- テスト固有のイベントや metadata は追加せず、ユーザーIDから群を再現し、宝箱を開けた率、値札から購入に至った率、自己診断側の購入率を人単位で比較した。
- 決済画面まで来る人も自己診断側の購入も従来と変わらなかったため、2026-12-04の本人判断で全員を `lock` に戻した。

## friend-welcome

- 版は `ja_friend_welcome_skip_v1_20261202`。期間は2026-12-02 13:34〜同日夜。
- 対象は日本語版の友達診断の招待リンクを開いた人。従来の `show` は質問の前に「ようこそ」画面（4枚、19秒と消える演出2秒）を表示し、`skip` はすぐに質問を表示した。
- テスト前の比較では、リンクを開いてから1問目に答えるまでの時間が「ようこそ」画面の導入前の約13秒から導入後は約34秒に延びていた。
- ``sha256(`${VERSION}:${招待コード}`)`` の先頭バイトが奇数なら `skip`、偶数なら `show`。招待コードがないときは `show`。
- 日本語版の `friend_landing_viewed`、`friend_answer_started`、`friend_answer_completed` に `welcome_test`（版）と `welcome_group` を記録した。`friend_landing_viewed` の `intro` は `show` で `welcome_v1`、`skip` で `none`。最後まで見た人は `friend_welcome_finished` を `/api/event` 経由で1回送った。終了後は `intro=none` を送り、`welcome_test` と `welcome_group` は付けない。
- `skip` は1問目に答える友達が少し多く、30問を答え終える友達と自分も診断する友達は従来と変わらなかった。待ち時間を省けるため、2026-12-02の本人判断で全員を `skip` にした。

## full-access-promo-chest

- 版は `ja_full_access_promo_chest_v1_20261127`。期間は2026-11-27〜2026-11-29。
- 対象は日本語の自己診断結果ページで、末尾のカードが宝箱を開く条件（日本円の完全版の見積もり）を満たす人。従来の `card` は解放内容を並べた課金カードから演出を開き、`chest` は末尾の小窓に置いた宝箱がそのまま全画面に広がって開いた。
- ``sha256(`${VERSION}:${ownerToken}`)`` の先頭バイトが奇数なら `chest`、偶数なら `card`。
- 末尾が画面に入ったときの `paywall_viewed`（`placement=inline`）で `metadata.promo_chest_arm`、`metadata.page`（`me`／`tako`）、`surface` を記録し、テスト期間は `metadata.promo_chest_test` に版を付けた。宝箱の押下は `paywall_scroll_clicked` の `metadata.entry=promo_chest` で記録し、`source` は自己診断結果ページで `promo_chest`、友達診断ページで `tako_promo_card`。終了後は `promo_chest_arm=chest` を送り、`promo_chest_test` は付けない。
- 押す人と宝箱を開く人が `chest` で大きく上回り、購入は下回らなかったため、2026-11-29から本人判断で全員を `chest` にした。友達診断ページの対象者（回答2人以上・未購入者）にも2026-12-02から同じ見せ方を適用した。
