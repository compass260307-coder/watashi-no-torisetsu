# 日本語トップのデザイン比較

試験名は `ja_top_design_v1_20261215`。公開日時は未定。日本語の `/` だけでデザインとコピーを一緒に比較する。個々の変更の効果は切り分けられない。

- A は従来の「友達には、こんなワタシが見えてたんだ」と中央のボタン。B は「友達から見たワタシは、どんな性格？」と新しい背景、下部のボタン。
- ブラウザの初回訪問で各50%の確率で振り分け、試験名をキーに localStorage へ保存する。別ブラウザ、保存領域を消した場合は再抽選。保存不可なら A を表示し試験外。開発時の `/?topDesign=a` と `/?topDesign=b` は確認用で、割り当てを保存せず試験の識別情報を送らない。
- 計測は既存の events を利用する。top_viewed と top_cta_clicked に top_design_test、top_design_group、top_viewport、acqSource、acqMedium を付ける。初回表示幅640px未満は mobile、それ以上は pc。画面幅による区分で機種判定ではない。
- 主指標はトップを見た訪問のうち同じ session_id で diagnosis_completed が記録された割合。副指標はボタン押下率と診断開始率（diagnosis_started は診断ページを開いたときの既存イベント）。画面の再表示・イベントの重複は各訪問で1回。A/B両方の表示がある訪問は除く。診断済みの転送など、従来の top_viewed の発火条件は変えない。
- [集計SQL](../scripts/top-design-results.sql) は初回記録の翌日0時から丸7日間（日本時間）を対象に、終了後30分までの操作を含める。期間が満ちる前は行を返さない。viewport、source、medium が全て NULL の行が全体。内訳の行と足し合わせない。日をまたいだ途中経過で採用を決めない。
- 配信後は events で試験名の付いた top_viewed が両群にあり、top_cta_clicked も同じ群で届くか確認する。片群の欠落、偏り、イベントの送信失敗はブラウザのネットワーク記録と events で調べる。テストの自動停止・自動採用はない。
- 停止するときはビルド環境に `NEXT_PUBLIC_TOP_DESIGN_TEST=off` を設定し、再ビルドして反映する。全員に従来版を表示し、試験の識別情報を送らない。再試験では版名を変える。公開は本人の承認後に行う。

ローカルの確認は `node scripts/verify-top-design.mjs http://127.0.0.1:3146`。本番用ビルドでは `node scripts/verify-background-cache.mjs http://127.0.0.1:3147` も行う。いずれもローカル専用で外部送信を遮断する。
