// 結果ページ (/me) の招待カード (ResultInviteCard) を出す時期の出し分け (A/B、2026-12-01〜12-02、終了・全員 end)。
//
// 2026-12-01 11:57〜2026-12-02 17:59 に end / friends を半々で出し分けた。friends は友達の回答をもらう人が
//   増え、完全版の購入ははっきりした差が出ていなかったため、本人の判断で終了し、全員 friends にした。
//   過去の出し分けを集計し直すときは、下の計算で群を再現し、終了時刻 (2026-12-02 17:59 JST) までに絞る。
//
// 2026-12-03 に全員 end (従来の一番下) へ戻した (本人の判断)。テストの人を追い直すと、friends の群は
//   結果ページ側の完全版の購入が少なく、その差は ⑤ の章の終わり (カードが出る場所) より後だけに
//   出ていた。友達の回答をもらう人の差は、追い直すと偶然の範囲まで縮んでいた。
//   全員 friends だった期間 (2026-12-02 17:59〜この変更の本番反映) の計測は me_friends_end 系になっている。
//
// 背景: このカードは「一番下の課金カードが見えてから5秒後」に出る。結果ページを一番下まで
//   読む人は約半分で、カードを見た人のうち招待を押す人は少ない。友達診断ページの回答0人の画面では、
//   同じカードでも押す人がずっと多い。最後の課金カードの直後だと「買う」と「送る」がぶつかる
//   (推測)。友達から見た自分の話をしている「⑤ 友達から見たあなた」の章を読み終えたところで
//   出すと、見る人も押す人も増えるかを確かめる。
//
// - end (従来): 一番下の課金カード (id="fullaccess-promo") が見えてから5秒後。
// - friends (新): ⑤ の章の終わりの目印 (id="result-friends-chapter-end") が見えてから5秒後。
//   目印が無いページでは従来の場所で出す。
//   カードの中身・回数 (1人2回まで)・2回目の条件・友達診断ページを見たあとの条件は、どちらも同じ。
//
// 群 = sha256(`${VERSION}:${ownerToken}`) の先頭バイトが奇数なら friends、偶数なら end。
//   計算できないときは end。ほかの出し分けとは別の文字列で分けるので、互いに独立に半々になる。
// 計測: 新しいイベント名は足さない。friends の群でカードを出したときだけ、surface / source を
//   me_friends_end (2回目は me_friends_end_again、友達診断ページを見たあとは me_friends_end_after_tako)
//   にする (end の群は従来どおり me_read_end 系)。
//   判定 (本人の決定): テスト開始後に診断した日本語の人を owner_token から上の計算で群に分け、
//   友達診断率 (診断から48時間以内に友達の回答が1件以上) と課金率を比べる。
// 終了後: resultInviteCardTimingFor は常に end を返す。計測も従来の形 (me_read_end 系) だけになる。
//   friends の形 (目印・計測名・ローカル確認用の inviteCardTiming=friends) は、過去の集計と見比べのために残す。

export const RESULT_INVITE_CARD_TIMING_TEST_VERSION =
  "ja_result_invite_card_timing_v1_20261201";

export type ResultInviteCardTiming = "end" | "friends";

export function isResultInviteCardTiming(
  value: unknown,
): value is ResultInviteCardTiming {
  return value === "end" || value === "friends";
}

/** friends の群でカードを出す目印。⑤ 友達から見たあなた の章の終わりに置く。 */
export const RESULT_INVITE_CARD_FRIENDS_ANCHOR_ID = "result-friends-chapter-end";

/** friends の群でカードを出したときの計測の surface / source。 */
export const RESULT_INVITE_CARD_FRIENDS_SOURCE = "me_friends_end";
export const RESULT_INVITE_CARD_FRIENDS_AGAIN_SOURCE = "me_friends_end_again";
export const RESULT_INVITE_CARD_FRIENDS_AFTER_TAKO_SOURCE =
  "me_friends_end_after_tako";

// 2026-12-02 に終了し全員 friends にしたあと、2026-12-03 に全員 end (一番下の課金カードの5秒後) へ戻した
//   (本人の判断)。群の計算はしない。呼び出し側 (本人ごとに群を求める作り) はそのまま使えるよう、引数は残す。
export async function resultInviteCardTimingFor(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  ownerToken: string | null | undefined,
): Promise<ResultInviteCardTiming> {
  return "end";
}
