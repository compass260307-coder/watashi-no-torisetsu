// 友達診断の招待カード（日本語・友達の回答0人）の見た目の出し分け（A/B）。
//
// いまは出し分けをしていない（全員 classic）。
//
// 直前の出し分け: classic 対 challenge（2026-12-02 08:23〜同日夜、終了・全員 classic）。
//   challenge は招待を押す人・友達の回答が届く人が増えず、少なめに出ていたため、本人の判断で終了した。
//   計測の card_look_test はこの版の名前のまま付き続け、card_look は classic だけになる。
//   集計し直すときは、終了時刻（この変更の本番反映）までに絞る。
//   背景: 結果ページ末尾の招待カードは、見た人のうち押す人が少なく、押しても友達の回答が届く割合が低い。
//   カードと友達に届く文が「教えて」というお願いの形になっていて、送る側も受け取る側も頼みにくい（推測）。
//   見出しと届く文を「何%分かってる？」と試してもらう形にすると、押す人・届く人が増えるかを確かめる。
//
// - classic（従来）: 見出し「友達から見たあなたは？」・2人のフェルトの絵・「[LINE のロゴ] LINEで友達に送る」
//   ・「[X のロゴ] Xで送る」・届く文「友達から見たわたしを教えて！…」。
// - challenge（新）: 見出し「友達は、あなたを何%分かってる？」・フェルトの封筒（紙ひこうき）の絵・
//   文字だけの「LINEで招待する」「Xで送る」（ロゴと文字の LINE・X が重なるのをやめる。LINE のロゴは
//   文中に使えない決まりがあるので、ロゴを文字の代わりにはしない）・届く文
//   「私のこと何%分かってるか、試してみて！30問・登録なしだよ」。「結果の見本を見る」・その他・コピーは同じ。
//
// 出す場所: 友達診断ページの回答0人の招待カード（TakoFriendTabs）と、自己診断結果ページの招待カード
//   （ResultInviteCard）。同じ人には、どちらでも同じ見た目が出る。
//   2人目の招待（TakoSecondFriendInvite）と見本ページの招待カード（TakoDemoInvite）は classic のまま。
//
// 群 = sha256(`${VERSION}:${ownerToken}`) の先頭バイトが奇数なら challenge、偶数なら classic。
//   本人を特定できないとき・計算できないときは classic。ほかの出し分け（結果ページの招待カードを出す時期
//   など）とは別の文字列で分けるので、互いに独立に半々になる。
// 計測: 新しいイベント名は足さない。招待カードの tako_invite_ui_shown と friend_invite_clicked の
//   metadata に card_look / card_look_test を付ける（LockedInviteShare）。
//   判定は、招待カードを見た人を owner_token で群に分け、招待を押した人・友達の回答が届いた人・購入を
//   人単位で比べる。流入（広告・検索や直接・友達の招待）ごとに分けて見る。
// やめるとき: takoInviteCardLookFor が常にどちらかを返すようにする。
//   challenge の描画は残しているが、いまは出さない。
//
// その前の出し分け: classic 対 sample（届く結果の見本つき、版 ja_tako_invite_card_look_v1_20261130、
//   2026-11-30〜12-01）。sample は招待を押す人が減り、友達の回答が届いた人は変わらなかったので終えた。
//   sample の描画は残しているが、いまは出さない。

export const TAKO_INVITE_CARD_LOOK_TEST_VERSION = "ja_tako_invite_card_challenge_v1_20261202";

export type TakoInviteCardLook = "classic" | "sample" | "challenge";

export function isTakoInviteCardLook(value: unknown): value is TakoInviteCardLook {
  return value === "classic" || value === "sample" || value === "challenge";
}

// 2026-12-02 に終了 (本人の判断): 全員 classic に戻す。群の計算はやめる。
//   呼び出し側 (本人ごとに群を求める作り) はそのまま使えるよう、引数は残す。
export async function takoInviteCardLookFor(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  ownerToken: string | null | undefined,
): Promise<TakoInviteCardLook> {
  return "classic";
}
