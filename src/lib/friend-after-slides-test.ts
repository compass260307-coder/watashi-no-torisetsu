// 友達が30問に答え終えたあと、答え終えた画面へ移る前に短い待ち画面 (スライド3枚・11.5秒) を
// 出すかどうかの出し分け (A/B。日本語版のみ。2026-12-04 に終了し、全員 slides)。
//
// 背景: 答え終えた友達のうち、自分も診断ページを開くのは約半分。答え終えた画面の「自分も診断」の
//   案内は画面の下のほうにあり、そこまで読まずに帰る人が多い。待ち画面のスライドなら、答え終えた
//   全員に「次はあなたの番」を伝えられる (本人の案)。回答は「結果を見る」を押した時点で保存済みなので、
//   待ち画面で帰る人がいても、招待した人に回答は届く。
//
// 版の移り変わり:
//   - v1 (ja_friend_after_slides_v1_20261202、2026-12-02 16:20〜12-03): 3枚を見せたら自動で答え終えた画面へ。
//     押すものが無く、自分も診断を始める割合は classic と変わらなかった。
//   - v2 (この版、2026-12-03〜): 3枚の中身を入れ替え (届けた / 答え合わせ / あなたの番)、最後に
//     「自分も診断する」「理解度の結果を見る」のボタンを出して止まる (FriendAfterAnswerLoader)。
//     版の文字列が変わるので群も分け直しになる。v1 の数字と混ぜずに、after_test で分けて数える。
//
// - classic (従来): 保存が終わったら、すぐ答え終えた画面へ。
// - slides (新): 保存が終わったら、components/friend/FriendAfterAnswerLoader の3枚を出し、ボタンで選んでもらう。
//
// 群は招待コードで決める (同じ人の友達はみんな同じ見せ方)。計算はサーバー側
//   (friend-after-slides-test-server.ts)。ようこそ画面の出し分け (friend-welcome-test.ts) とは
//   別の文字列で分けるので、互いに独立に半々になる。
// 計測: friend_answer_completed の metadata に after_test (この版) と after_group を付ける
//   (日本語版だけ)。slides の群で3枚を見終えてボタンが出たら friend_after_slides_finished を1回送る
//   (/api/event 経由)。「自分も診断する」は friend_to_diagnosis_clicked (metadata.source=after_slides)。
//   判定は群ごとに、答え終えた友達が同じ訪問で自分も診断を始めた・終えた割合と、
//   slides の群でボタンまで見た割合・それぞれのボタンを押した割合。
// 止め方: 環境変数 FRIEND_AFTER_SLIDES_TEST=off で全員 classic。
// 終了 (2026-12-04、本人の判断): 答え終えたあとに自分も診断を始めた割合が slides 47.1% 対 classic 35.2% だったので、
//   全員を slides にした (friend-after-slides-test-server.ts)。
export const FRIEND_AFTER_SLIDES_TEST_VERSION = "ja_friend_after_slides_v2_20261203";

export type FriendAfterSlidesGroup = "classic" | "slides";
