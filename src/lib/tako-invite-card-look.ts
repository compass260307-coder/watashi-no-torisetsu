// 友達診断の招待カード（日本語・友達の回答0人）の見た目の出し分け（A/B。2026-11-30〜12-01、終了・全員 classic）。
//
// 背景: 友達診断ページの回答0人の画面で、招待カードを見た人のうち招待を押すのは約3割。
//   押さなかった人のほとんどは「結果の見本を見る」を開いておらず、何が届くのかを見ないまま離れている。
//   届く結果の実物をカードの中に置くと、押す人が増えるかを確かめる。
//
// - classic（従来）: 見出し・「結果の見本を見る」のリンク・フェルトの絵。
// - sample（新）: 絵の代わりに、届く結果の見本（空色のカード・押すと見本ページ）と、
//   まだ開いていない「あなたは？？？」の札を置く。LINE のボタンに光が流れる。
//   見出しと、送るボタンの並び・文言はどちらも同じ。
//
// 出す場所: 友達診断ページの回答0人の招待カード（TakoFriendTabs）と、自己診断結果ページを
//   読み切った人に出る招待カード（ResultInviteCard）。同じ人には、どちらでも同じ見た目が出る。
//   2人目の招待（TakoSecondFriendInvite）と見本ページの招待カード（TakoDemoInvite）は classic のまま。
//
// 群 = sha256(`${VERSION}:${ownerToken}`) の先頭バイトが奇数なら sample、偶数なら classic。
//   本人を特定できないとき・計算できないときは classic。ほかの出し分けとは別の文字列で分けるので、
//   互いに独立に半々になる。
// 計測: 新しいイベント名は足さない。招待カードの tako_invite_ui_shown と friend_invite_clicked の
//   metadata に card_look / card_look_test を付ける（LockedInviteShare）。
//   判定は、招待カードを見た人を owner_token で群に分け、招待を押した人・友達の回答が届いた人を
//   人単位で比べる。流入（広告・検索や直接・友達の招待）ごとに分けて見る。
// やめるとき: takoInviteCardLookFor が常にどちらかを返すようにする。

export const TAKO_INVITE_CARD_LOOK_TEST_VERSION = "ja_tako_invite_card_look_v1_20261130";

export type TakoInviteCardLook = "classic" | "sample";

export function isTakoInviteCardLook(value: unknown): value is TakoInviteCardLook {
  return value === "classic" || value === "sample";
}

// 2026-12-01 に終了: sample は classic より招待を押す人が減り、友達の回答が届いた人は変わらなかった。
//   全員 classic に戻す。群の計算はやめ、計測の card_look は classic だけになる。
// 呼び出し側 (本人ごとに群を求める作り) はそのまま使えるよう、引数は残す。
export async function takoInviteCardLookFor(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  ownerToken: string | null | undefined,
): Promise<TakoInviteCardLook> {
  return "classic";
}
