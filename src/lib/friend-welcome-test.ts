// 友達診断の「ようこそ」画面を出すかどうかの出し分け（A/B。2026-12-02 13:34〜同日夜、終了・全員 skip、日本語版のみ）。
//
// 終了: skip は1問目に答える友達が少し多く、30問を答え終える友達・自分も診断する友達は show と変わらなかった。
//   ようこそ画面の待ち時間を無くせるので、本人の判断で全員 skip にした。ようこそ画面の部品
//   (FriendWelcomeLoader) と show の流れは、確認用の表示のために残している。
//   終了後は計測の metadata に welcome_test / welcome_group を付けない（出し分けをしていた期間の行だけが群を持つ）。
//
// 背景: 友達が招待リンクを開いた訪問のうち、1問目に答えるのは約半分。日本語版はリンクを開くと
//   「ようこそ」画面（4枚・19秒 + 消える2秒。components/friend/FriendWelcomeLoader.tsx）が出て、
//   終わるまで答えられない。開いてから1問目までの時間は、ようこそ画面を入れる前の約13秒から約34秒に延び、
//   1問目に答える割合は入れる前より低いまま（前後比較なので断定はできない）。半分の友達には出さずに比べる。
//
// - show（従来）: ようこそ画面を出してから質問へ。
// - skip（新）: ようこそ画面を出さず、開いたらすぐ質問の画面（韓国語版などと同じ）。
//
// 群は招待コードで決める（同じ人の友達はみんな同じ見せ方）。計算はサーバー側
//   （friend-welcome-test-server.ts）。ほかの出し分けとは別の文字列で分けるので、互いに独立に半々になる。
// 計測: friend_landing_viewed / friend_answer_started / friend_answer_completed の metadata に
//   welcome_test（この版）と welcome_group を付ける（日本語版だけ）。show の群でようこそ画面を
//   最後まで見たときは friend_welcome_finished を1回送る（/api/event 経由）。
//   判定は、開いた訪問のうち1問目に答えた割合（群ごと）と、招待した人に回答が届いた割合（招待コードごと）。
// 止め方（出し分けをしていた間）: 環境変数 FRIEND_WELCOME_TEST=off で全員 show。終了後は使わない。
export const FRIEND_WELCOME_TEST_VERSION = "ja_friend_welcome_skip_v1_20261202";

export type FriendWelcomeGroup = "show" | "skip";

export function isFriendWelcomeGroup(value: unknown): value is FriendWelcomeGroup {
  return value === "show" || value === "skip";
}
