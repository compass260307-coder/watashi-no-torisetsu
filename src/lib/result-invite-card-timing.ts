// 結果ページ (/me) の招待カード (ResultInviteCard) を出す時期の出し分け (A/B、2026-12-01、終了・全員 end)。
//
// 2026-12-01 11:57〜同日夜に end / friends を半々で出し分けた。friends はカードを見る人・友達の回答をもらう人が
//   増える向きだったが、完全版の購入が少なめに出る兆しがあったため、本人の判断で同日中に終了し、全員 end (従来) にした。
//   過去の出し分けを集計し直すときは、下の計算で群を再現する。friends の見せ方は、ローカル確認用の
//   &inviteCardTiming=friends でだけ出せる。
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
// 終了後: resultInviteCardTimingFor は常に end を返す (2026-12-01 夜〜)。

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

export async function resultInviteCardTimingFor(
  ownerToken: string | null | undefined,
): Promise<ResultInviteCardTiming> {
  // 出し分けは終了 (2026-12-01、本人の判断)。全員を従来の時期 (一番下の課金カードの5秒後) にする。
  void ownerToken;
  return "end";
}

/** 終了した出し分けの群を、集計のために再現する (sha256 の先頭バイトが奇数なら friends)。本番の表示には使わない。 */
export async function resultInviteCardTimingArmForAnalysis(
  ownerToken: string | null | undefined,
): Promise<ResultInviteCardTiming> {
  if (!ownerToken) return "end";
  try {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) return "end";
    const data = new TextEncoder().encode(
      `${RESULT_INVITE_CARD_TIMING_TEST_VERSION}:${ownerToken}`,
    );
    const digest = new Uint8Array(await subtle.digest("SHA-256", data));
    return digest[0] % 2 === 1 ? "friends" : "end";
  } catch {
    return "end";
  }
}
