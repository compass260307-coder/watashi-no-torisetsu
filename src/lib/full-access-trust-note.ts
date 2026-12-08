// 完全版の宝箱の値札の画面で、購入ボタンの下に出す信頼の1行
// （「{無料診断の累計完了者数}人以上のお客様から信頼されています」）の出し分け（A/B。2026-12-01〜12-02、終了・全員 show）。
//
// 背景: この1行は 2026-11-23（PR #388）にほかの6つの変更と一緒に入り、出していない群が一度も無いため、
//   過去のデータからは購入への効果を切り分けられない。本人の指示「効果を調査、効果がなければ削除」（2026-12-01）。
//   また数字の中身は無料診断の累計完了者数で、買った人の数ではない。
//
// - show（従来）: 「買い切り（月額なし）・30日間の返金保証つき」の下に信頼の1行を出す。
// - hide: 信頼の1行を出さない。ほかは同じ。
//
// 群 = sha256(`${VERSION}:${ownerToken}`) の先頭バイトが奇数なら hide、偶数なら show。
//   本人を特定できないとき・計算できないときは show。ほかの出し分けとは別の文字列で分けるので、互いに独立に半々になる。
//   自己診断結果ページと友達診断ページの宝箱の両方が対象（同じ人は同じ群）。課金カード・3コースのカードの同じ行は対象外。
// 計測: 新しいイベント名は足さない。宝箱の paywall_viewed と paywall_plan_viewed（placement: "treasure"）の metadata に
//   trust_note（show / hide）を付ける（metadata は20項目までなので、テストの版は付けず、この版の名前と期間で見分ける）。
// 判定: 値札を見た人（step: coupon_received、page=me）を owner_token で群に分け、購入ボタンを押す率と購入を人単位で比べる。
//   hide の群が目立って下がっていなければ、1行を消す。
// やめるとき: fullAccessTrustNoteFor が常にどちらかを返すようにする。

export const FULL_ACCESS_TRUST_NOTE_TEST_VERSION = "ja_full_access_trust_note_v1_20261201";

export type FullAccessTrustNote = "show" | "hide";

// 2026-12-02 に終了（本人の判断）: 出さない群で購入は増えず、出して悪いことはないので、全員に出す。
//   群の計算はやめ、計測の trust_note は show だけになる。
//   呼び出し側（本人ごとに群を求める作り）はそのまま使えるよう、引数は残す。
// 2026-12-09 本人の判断で、全員に出さない（hide）に変える。値札の画面の要素を減らすため
//   （本人「なんかごちゃごちゃしている」。出し分けで、出さない群で購入は下がらなかった）。計測の trust_note は hide だけになる。
export async function fullAccessTrustNoteFor(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  ownerToken: string | null | undefined,
): Promise<FullAccessTrustNote> {
  return "hide";
}
