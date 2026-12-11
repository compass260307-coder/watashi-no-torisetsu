"use client";

import {
  preloadRouletteScene,
  ResultUpgradeTreasure,
  ROULETTE_WHEEL_800_POLISHED_SRC,
  ROULETTE_WHEEL_800_SRC,
  ROULETTE_WHEEL_1000_SRC,
  type TreasureBenefit,
  type TreasureOffer,
} from "@/components/result-upgrade/ResultUpgradeTreasure";
import { THREE_COURSE_PAYWALL_VERSION } from "@/lib/access-products";
import {
  jaFullAccessOfferForArm,
  jaFullAccessOfferForQuote,
  type JaFullAccessPriceArm,
} from "@/lib/full-access-pricing";
import { FULL_ACCESS_TREASURE_LAYOUT, type FullAccessTreasureLayout } from "@/lib/full-access-treasure-layout";
import { FULL_ACCESS_TREASURE_MOTION, type FullAccessTreasureMotion } from "@/lib/full-access-treasure-motion";
import { FULL_ACCESS_TREASURE_RECEIVE, type FullAccessTreasureReceive } from "@/lib/full-access-treasure-receive";
import { FRIEND_RAW_ANSWERS_SOURCE, normalizePaywallSource } from "@/lib/paywall-source";
import { LOCK_SECTION_NAMES } from "@/lib/lock-section-names";
import type { FullAccessPerkScreen } from "@/lib/full-access-perk-screen-test";
import type { FullAccessRouletteStyle } from "@/lib/full-access-roulette-test";
import { fullAccessTreasureLead } from "@/lib/full-access-treasure-lead";
import { DIAGNOSIS_COUNT_SNAPSHOT } from "@/lib/proof-stats";
import type { FullAccessTrustNote } from "@/lib/full-access-trust-note";
import { track } from "@/lib/track";
import { trackingPageFromPathname } from "@/lib/tracking-page";
import type { FullAccessQuoteState } from "@/lib/use-full-access-quote";
import { useEffect, useRef, useState } from "react";
import { FullAccessCta } from "./FullAccessCta";
import { rememberFullAccessCheckoutLeft } from "@/lib/full-access-checkout-return";

export type FullAccessReveal = "treasure" | "roulette";

// 日本語Webの完全版では、サーバーの見積もりに合わせてルーレットの大当たり、クーポン券、値札をそろえる。
// 表示した額のクーポンが必ず当たることを回す前に伝える。

const COUPON_RECEIVED_KEY = "torisetsu_full_access_coupon_received";

export function fullAccessCouponReceived(): boolean {
  try {
    return window.sessionStorage.getItem(COUPON_RECEIVED_KEY) === "1";
  } catch {
    return false;
  }
}

const COUPON_RECEIVED_EVENT = "torisetsu:full-access-coupon-received";

/** 受け取った瞬間に、ページ側の表示（ページ末尾の宝箱）を切り替えるための購読。 */
export function subscribeFullAccessCouponReceived(onChange: () => void): () => void {
  window.addEventListener(COUPON_RECEIVED_EVENT, onChange);
  return () => window.removeEventListener(COUPON_RECEIVED_EVENT, onChange);
}

function saveCouponReceived() {
  try {
    window.sessionStorage.setItem(COUPON_RECEIVED_KEY, "1");
  } catch {
    /* 保存できなくても演出は続ける */
  }
  window.dispatchEvent(new Event(COUPON_RECEIVED_EVENT));
}

// 課金カード（FULL_ACCESS_SELF_UNLOCKS）と同じ解放内容（2026-12-04）。
// 絵は宝箱の世界観にそろえた羊毛フェルトの絵（背景透過）で、実際に手に入るものを模した見本にする
// （2026-11-25。記号的な絵だと、何が手に入るのか想像しにくいため）。
// 絵の中の文字（見出し・「相性 86%」・「理解度 89%」・チャットの文など）は見本で、その人自身の結果ではない。
// 特典の中身を変えるときは、絵の中の文字も合わせて作り直す。
export type FullAccessBenefitKey = "sections" | "bigdata" | "book" | "chat" | "fortune" | "aisho" | "friends" | "rawAnswers" | "report" | "wallpaper";

type FullAccessBenefit = Omit<TreasureBenefit, "label"> & { key: FullAccessBenefitKey };

// current 群で使う本番の文言・並び。診断人数は両群で同じ数字にする。
const SECTIONS_VOLUME_BODY = "全9章・7,000字以上が、ぜんぶ読めます";

// 押した入口の特典を先頭にし、残りはこの順に表示する（2026-12-04）。
// 9つ目の「116万人の中のあなた」は目玉の特典として、どの入口から開いても2番目に出す（2026-12-04 本人の明示的な決定）。
const FULL_ACCESS_BENEFITS_CURRENT: readonly FullAccessBenefit[] = [
  {
    key: "bigdata",
    short: "116万人の\n中のあなた",
    title: "116万人の中のあなた",
    body: "相性の一番良い人は何人？ 友達の目にはどう映ってる？ 116万人のデータと比べて、あなたの個性とめずらしい強みを数字で出します",
    // 結果ページの章⑦（BigDataReport）の見本の絵。絵の中の数字（「上位3%」など）は見本で、その人自身の結果ではない。
    image: "/result-upgrade/benefit-sample-bigdata-c.webp",
  },
  {
    key: "friends",
    // 1人目の結果は無料なので、有料になる範囲を名前で示す（2026-12-01 本人の指定。それまでは「友達診断の結果」）。
    short: "2人目以降の\n友達診断",
    title: "2人目以降の友達診断結果",
    body: "友達から見たキャラ・性格のギャップ・恋愛傾向まで、友達ごとの結果をすべて読めます",
    // 友達ごとの結果カード3枚（「友達から見たあなた」「理解度 89%」）。
    image: "/result-upgrade/benefit-sample-friends.webp",
  },
  {
    key: "rawAnswers",
    short: "友達の\n生の回答",
    title: "友達の生の回答を解放",
    body: "友達があなたについて答えた30問を、1問ずつ確認できます",
    image: "/result-upgrade/benefit-sample-raw-answers.webp",
  },
  {
    key: "report",
    // 名前を「分析レポート」「みんなから見た分析レポート」から言い換え（2026-12-01 本人が見比べて選択）。
    short: "他己分析\nレポート",
    title: "他己分析レポート",
    body: "友達の回答をまとめた他己分析PDF。回答が増えるたびに何度でも更新できます",
    // 「みんなから見たあなた」のグラフのページ（自分と友達の比較）。
    image: "/result-upgrade/benefit-sample-report.webp",
  },
  {
    key: "book",
    // 「専用の」から言い換え（2026-12-01 本人の指定）。
    short: "あなた専用の\n電子書籍",
    title: "16ページ以上の専用電子書籍",
    body: "あなたの性格や特徴を一冊に。保存・印刷して、いつでも読み返せます",
    // 表紙「ワタシのトリセツ」と中の見開き、「16ページ以上」の札。
    image: "/result-upgrade/benefit-sample-book.webp",
  },
  {
    key: "chat",
    // 何ができるかが分かる名前に言い換え（2026-12-01 本人の指定。それまでは「Aliceとチャット」）。
    short: "占い師Aliceに\n悩み相談",
    title: "専属占い師Aliceとのチャット",
    body: "あなたの性格や星を理解したAliceが、恋愛・仕事・人間関係の悩みに答えます",
    // Aliceと、相談と返事のやりとりが映ったスマホ。
    image: "/result-upgrade/benefit-sample-chat.webp",
  },
  {
    key: "fortune",
    short: "Aliceの\n占い",
    title: "Aliceの占いをすべて解放",
    body: "西洋占星術の「運命の設計図」と、恋愛・仕事・人間関係を占うタロット",
    // 「運命の設計図」の星図と、タロット3枚（恋愛・仕事・友人）。
    image: "/result-upgrade/benefit-sample-fortune.webp",
  },
  {
    key: "aisho",
    short: "相性診断",
    title: "相性診断をすべて解放",
    body: "恋愛・友情・仕事での相性から、すれ違いやすいポイントまで読み解けます",
    // 2体のキャラクターと「相性 86%」、4場面（恋愛・友情・仕事・すれ違い）の札。
    image: "/result-upgrade/benefit-sample-aisho.webp",
  },
  {
    key: "sections",
    short: "診断結果\nぜんぶ",
    // 読める量を数字で見せる（2026-12-01 本人が見比べて選択）。7,000字は、全32タイプの鍵の後ろの本文を数えた値
    // （7,412〜8,181字、2026-12-01）から、どのタイプでも言える値にしたもの。鍵つきの本文を足し引きしたら数え直す。
    shortBody: SECTIONS_VOLUME_BODY,
    title: "自己診断結果のすべてを解放",
    body: "恋愛・キャリアの深掘りから、周りから見た印象まで、ロック中の9セクション・7,000字以上をすべて読めます",
    // 星の錠前が外れて、見出しつきのページ（恋愛・仕事・人間関係・注意点・もしも）が飛び出す絵。全員に同じ絵を出す。
    image: "/result-upgrade/benefit-sample-sections.webp",
  },
  {
    // 10個目の特典（2026-12-08 本人の明示的な決定）。自分のタイプのキャラの壁紙3枚とアイコン1枚。
    key: "wallpaper",
    short: "キャラの\n壁紙・アイコン",
    title: "キャラの壁紙とアイコン",
    // 2026-12-11 本人が 107 を選び、「あなたのトリセツ」の壁紙を足して4枚にした（小説の枠はそのまま）。
    body: "あなたのトリセツが書かれた壁紙と、キャラの壁紙3枚・アイコン。保存してすぐ使えます",
    // 手前にキャラの壁紙のスマホ、左奥にトリセツ壁紙のスマホ、丸いアイコン2つ、「壁紙4枚＋アイコン」の札。絵の中のキャラは見本で、その人自身のタイプではない。
    image: "/result-upgrade/benefit-sample-wallpaper-4.webp",
  },
];

// current 群では、鍵つきの本文から開いたとき、押した鍵の中身を先頭のカードの見出しにする。
const SECTION_HERO_TITLES: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(LOCK_SECTION_NAMES).map(([source, name]) => [source, `${name}を解放`]),
);

// 鍵つきの本文で読める量（先頭のカードの2行目）。本人が見比べて選択（2026-12-09。それまでは「全9章・7,000字以上が、ぜんぶ読めます」）。
// 2行になり、375×667 では枠に約1pxかかるが、本人が実物を見てこの文に決めた。
const SECTIONS_VOLUME_BODY_REFINED = "7,000文字以上のロックされた自己診断結果が解放されます";

// 押した入口の特典を先頭にし、残りはこの順に表示する（2026-12-04）。
// 9つ目の「114万人の中のあなた」は目玉の特典として、どの入口から開いても2番目に出す（2026-12-04 本人の明示的な決定）。
const FULL_ACCESS_BENEFITS: readonly FullAccessBenefit[] = [
  {
    key: "bigdata",
    // 何が分かるかまで言う名前にする（2026-12-09 本人の指定。それまでは「114万人の中のあなた」）。
    short: "116万人中の\nあなたの性格傾向",
    title: "116万人中のあなたの性格傾向",
    body: "相性の一番良い人は何人？ 友達の目にはどう映ってる？ 116万人のデータと比べて、あなたの個性とめずらしい強みを数字で出します",
    // 結果ページの章⑦（BigDataReport）の見本の絵。絵の中の数字（「上位3%」など）は見本で、その人自身の結果ではない。
    image: "/result-upgrade/benefit-sample-bigdata-c.webp",
  },
  {
    key: "friends",
    // 1人目の結果は無料なので、有料になる範囲を名前で示す（2026-12-01 本人の指定。それまでは「友達診断の結果」）。
    // 2026-12-09 本人の指定で「の結果」まで言う（それまでは「2人目以降の友達診断」）。
    short: "2人目以降の\n友達診断の結果",
    title: "2人目以降の友達診断結果を解放",
    body: "友達から見たキャラ・性格のギャップ・恋愛傾向まで、友達ごとの結果をすべて読めます",
    // 友達ごとの結果カード3枚（「友達から見たあなた」「理解度 89%」）。
    image: "/result-upgrade/benefit-sample-friends.webp",
  },
  {
    key: "rawAnswers",
    // 何が手に入るかまで言う名前にする（2026-12-09 本人の指定。それまでは「友達の生の回答」）。
    short: "友達が答えた\n30問の回答",
    title: "友達の生の回答を解放",
    body: "友達があなたについて答えた30問を、1問ずつ確認できます",
    image: "/result-upgrade/benefit-sample-raw-answers.webp",
  },
  {
    key: "report",
    // 名前を「分析レポート」「みんなから見た分析レポート」から言い換え（2026-12-01 本人が見比べて選択）。
    // 2026-12-09 本人の指定で、届く形（PDF）まで言う（それまでは「他己分析レポート」）。
    short: "他己分析の\nPDFレポート",
    title: "他己分析レポート",
    body: "友達の回答をまとめた他己分析PDF。回答が増えるたびに何度でも更新できます",
    // 「みんなから見たあなた」のグラフのページ（自分と友達の比較）。
    image: "/result-upgrade/benefit-sample-report.webp",
  },
  {
    key: "book",
    // 中身はキャラごとの16ページの縦書き小説（「あなた」が主人公）。小説だと分かる名前にする（2026-12-09 本人が見比べて選択。
    // それまでは「あなた専用の電子書籍」）。
    short: "16ページ以上の\nあなた専用の小説",
    title: "16ページ以上のあなた専用の小説",
    body: "あなたが主人公の縦書き小説。保存・印刷して、いつでも読み返せます",
    // 表紙「ワタシのトリセツ」と中の見開き、「16ページ以上」の札。
    image: "/result-upgrade/benefit-sample-book.webp",
  },
  {
    key: "chat",
    // 占い師の要素を外し、AIメンターと呼ぶ（2026-12-09 本人の指定。それまでは「占い師Aliceに悩み相談」）。
    // 一覧の小さいカードは「AIメンターとの／相談機能」（2026-12-09 本人が見比べて選択）。
    short: "AIメンターとの\n相談機能",
    // 先頭のカードで題と説明が1行ずつに収まる長さにする（低い画面ではみ出さないため）。
    // 題は一覧とそろえて「AIメンターとの相談機能」（2026-12-09 本人の指定。直前は「AIメンターAliceとの相談機能」）。
    title: "AIメンターとの相談機能",
    body: "あなたの性格を理解したAliceが、恋愛・仕事・人間関係の悩みに答えます",
    shortBody: "恋愛・仕事・人間関係の悩みに答えます",
    // Aliceと、相談と返事のやりとりが映ったスマホ。
    image: "/result-upgrade/benefit-sample-chat.webp",
  },
  {
    key: "fortune",
    // 何を占えるかが分かる名前にする（2026-12-09 本人が見比べて選択。それまでは「Aliceの占い」）。
    // 一覧の名前は、絵の「運命の設計図」の札とつながる言い方。
    short: "運命の設計図と\nタロット占い",
    // 題は、ほかの特典と同じく「〜を解放」で終える（2026-12-09 本人の指定）。先頭のカードで題と説明が
    // 1行ずつに収まる長さにする（低い画面ではみ出さないため。2026-12-09 本人が見比べて選択）。
    title: "運命の設計図とタロットを解放",
    body: "西洋占星術の「運命の設計図」と、恋愛・仕事・人間関係を占うタロット",
    shortBody: "西洋占星術とタロットで、あなたを占います",
    // 「運命の設計図」の星図と、タロット3枚（恋愛・仕事・友人）。
    image: "/result-upgrade/benefit-sample-fortune.webp",
  },
  {
    key: "aisho",
    // 一覧での名前。「機能を解放」まで言って、何が手に入るかを分かりやすくする（2026-12-09 本人の指定）。
    short: "相性診断\n機能を解放",
    title: "相性診断をすべて解放",
    body: "恋愛・友情・仕事での相性から、すれ違いやすいポイントまで読み解けます",
    // 2体のキャラクターと「相性 86%」、4場面（恋愛・友情・仕事・すれ違い）の札。
    image: "/result-upgrade/benefit-sample-aisho.webp",
  },
  {
    key: "sections",
    // 一覧での名前。もらえるもの（結果ページの鍵がぜんぶ開く）が分かる言い方にする（2026-12-09 本人の判断。それまでは「診断結果 ぜんぶ」）。
    // 「鍵」より、結果ページのロックの表示と同じ「ロック」にする（同日、本人の指定）。
    short: "診断結果の\nロックを全解放",
    // 読める量を数字で見せる（2026-12-01 本人が見比べて選択）。7,000字は、全32タイプの鍵の後ろの本文を数えた値
    // （7,412〜8,181字、2026-12-01）から、どのタイプでも言える値にしたもの。鍵つきの本文を足し引きしたら数え直す。
    shortBody: SECTIONS_VOLUME_BODY_REFINED,
    // どの鍵から開いても、見出しはこれ1つにする（2026-12-09 本人の指定。一覧での名前と同じ言葉）。
    title: "診断結果のロックを全解放",
    body: "恋愛・キャリアの深掘りから、周りから見た印象まで、ロック中の9セクション・7,000字以上をすべて読めます",
    // 星の錠前が外れて、見出しつきのページ（恋愛・仕事・人間関係・注意点・もしも）が飛び出す絵。全員に同じ絵を出す。
    image: "/result-upgrade/benefit-sample-sections.webp",
  },
  {
    // 10個目の特典（2026-12-08 本人の明示的な決定）。自分のタイプのキャラの壁紙3枚とアイコン1枚。
    key: "wallpaper",
    short: "キャラの\n壁紙・アイコン",
    title: "キャラの壁紙とアイコン",
    // 2026-12-11 本人が 107 を選び、「あなたのトリセツ」の壁紙を足して4枚にした（小説の枠はそのまま）。
    body: "あなたのトリセツが書かれた壁紙と、キャラの壁紙3枚・アイコン。保存してすぐ使えます",
    // 手前にキャラの壁紙のスマホ、左奥にトリセツ壁紙のスマホ、丸いアイコン2つ、「壁紙4枚＋アイコン」の札。絵の中のキャラは見本で、その人自身のタイプではない。
    image: "/result-upgrade/benefit-sample-wallpaper-4.webp",
  },
];

// 2026-11-30〜12-09 は、鍵つきの本文から来た人の先頭のカードの見出しを、押した鍵の中身（「あなたの恋愛の続きを解放」など）に
// していた。2026-12-09 本人の指定で、どの鍵から来ても「診断結果のロックを全解放」1つにそろえた。

// 入口に対応する特典を先頭にする（2026-12-04）。
const ENTRY_HERO_KEYS: Readonly<Record<string, FullAccessBenefitKey>> = {
  [FRIEND_RAW_ANSWERS_SOURCE]: "rawAnswers",
  nav_locked_hoshiyomi: "chat",
  nav_locked_aisho: "aisho",
  nav_aisho_locked: "aisho",
  nav_locked_tarot: "fortune",
  nav_locked_unmei: "fortune",
};

/**
 * 見本表示専用（/dev/full-access-treasure-preview）: 値札の画面の文言を差し替えて見比べる（2026-12-01）。
 * 本番の呼び出しでは渡さない。未指定の項目は本番と同じ文言になる。
 */
export type FullAccessTreasureCopy = {
  /** 自己診断結果のカードが先頭のときの2行目。 */
  heroBody?: string;
  /** 特典カードの短い名前（一覧に出る2行）。 */
  shorts?: Partial<Record<FullAccessBenefitKey, string>>;
  /** 2枚目以降の並び（先頭のカードを除いた順）。挙げなかった特典は、もとの順で後ろに付く。 */
  order?: readonly FullAccessBenefitKey[];
  /** 宝箱の画面の見出し（2行）。 */
  lead?: readonly [string, string];
  /** 購入ボタンのすぐ下の行。 */
  guarantee?: string;
  /** false で信頼の1行を出さない。 */
  trust?: boolean;
};

const BENEFIT_NUMBERS = ["①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧", "⑨", "⑩"] as const;

/** 押した入口を先頭に移してから特典に番号を振る（2026-12-04）。 */
// 自己診断結果ページから開いたときの、2枚目以降の並び（左上から右へ。2026-12-09 本人の指定）。
// 先頭のカード（ふつうは「あなたの恋愛の続き」）はこの並びの前に置く。下部ナビの鍵から開いて先頭が別の特典になったときは、
// その特典をここから抜き、「本文」（sections）を2枚目に置く（2026-12-09 本人の指定）。友達診断ページは、もとの並びのまま。
const SELF_SURFACE_ORDER: readonly FullAccessBenefitKey[] = [
  "wallpaper",
  "chat",
  "fortune",
  "aisho",
  "book",
  "bigdata",
  "rawAnswers",
  "friends",
  "report",
];

function fullAccessBenefits(
  perkScreen: FullAccessPerkScreen,
  ctaSource: string | undefined,
  surface: "self" | "tako" | undefined,
  friendName: string | undefined,
  copy: FullAccessTreasureCopy | undefined,
): TreasureBenefit[] {
  const heroKey = (ctaSource && ENTRY_HERO_KEYS[ctaSource]) || (surface === "tako" ? "friends" : "sections");
  // 鍵つきの友達タブから来た人には、押した友達の名前で説明する。
  const benefits = perkScreen === "current" ? FULL_ACCESS_BENEFITS_CURRENT : FULL_ACCESS_BENEFITS;
  const hero = benefits.find((benefit) => benefit.key === heroKey)!;
  const sectionTitle = perkScreen === "current" && heroKey === "sections" && ctaSource ? SECTION_HERO_TITLES[ctaSource] : undefined;
  let heroShown = hero;
  if (heroKey === "friends" && friendName) {
    heroShown = { ...hero, body: `${friendName}から見たあなたも、ぜんぶ読めます` };
  } else if (sectionTitle) {
    heroShown = { ...hero, title: sectionTitle, body: copy?.heroBody ?? SECTIONS_VOLUME_BODY };
  } else if (perkScreen === "refined" && heroKey === "sections" && copy?.heroBody) {
    heroShown = { ...hero, body: copy.heroBody };
  }
  const restDefault = benefits.filter((benefit) => benefit !== hero);
  const order = copy?.order
    ?? (perkScreen === "current" || surface === "tako" ? undefined : heroKey === "sections" ? SELF_SURFACE_ORDER : ["sections", ...SELF_SURFACE_ORDER]);
  const rank = (key: FullAccessBenefitKey) => {
    const index = order?.indexOf(key) ?? -1;
    return index === -1 ? 100 + restDefault.findIndex((benefit) => benefit.key === key) : index;
  };
  const rest = order ? [...restDefault].sort((x, y) => rank(x.key) - rank(y.key)) : restDefault;
  return [heroShown, ...rest].map((benefit, index) => ({
    label: `特典${BENEFIT_NUMBERS[index]}`,
    title: benefit.title,
    short: copy?.shorts?.[benefit.key] ?? benefit.short,
    // 押した鍵に合わせた説明があるときは、一覧でもそれを出す。
    shortBody: index === 0 && heroShown !== hero ? benefit.body : benefit.shortBody ?? benefit.body,
    body: benefit.body,
    image: benefit.image,
  }));
}

function fullAccessOffer(
  perkScreen: FullAccessPerkScreen,
  ctaSource: string | undefined,
  layout: FullAccessTreasureLayout,
  motion: FullAccessTreasureMotion,
  receive: FullAccessTreasureReceive,
  surface: "self" | "tako" | undefined,
  friendName: string | undefined,
  couponJpy: number,
  reveal: FullAccessReveal,
  copy: FullAccessTreasureCopy | undefined,
): TreasureOffer {
  return {
    dialogLabel: reveal === "roulette" ? "Aliceからの特典ルーレット" : "Aliceからのプレゼント",
    // 友達診断ページ（surface: "tako"）では「友達診断してくれた」（2026-12-02。ページ末尾の小窓と同じ）。
    lead: copy?.lead ?? fullAccessTreasureLead(surface),
    // クーポン券の絵は額が描き込んであるので、額ごとに持つ。¥1,000 は価格テストの¥980・¥299の群と、クーポンの額のテストの¥1,000の群。
    couponSrc: couponJpy === 1000
      ? "/result-upgrade/coupon-full-access-1000.webp"
      : "/result-upgrade/coupon-full-access-800.webp",
    couponLabel: (couponJpy) => `リリース記念 ¥${couponJpy.toLocaleString("ja-JP")} OFFクーポン（完全版に使えます）`,
    offerSummary: (priceJpy, count) =>
      `クーポンを使うと、完全版が ${priceJpy.toLocaleString("ja-JP")}円。次の${count}つがすべて解放されます。`,
    benefits: fullAccessBenefits(perkScreen, ctaSource, surface, friendName, copy),
    refinedShelf: perkScreen === "refined",
    benefitStyle: layout,
    settledMotion: motion === "on",
    autoReceive: receive === "auto",
    // 先頭はその人が開けようとしたもの。勝手に次へ回さず、本人が指で送る。
    autoRotate: false,
    priceLayout: "row",
  };
}

// 宝箱の中の進み具合（2026-11-25 追加）。開いた人がどの場面で閉じているかを見る。
// chest_opened: 宝箱を押して開けた / coupon_received: 「受け取る」を押した / closed: 戻るで閉じた。
// closed には、そのときの場面（chest: 開ける前 / coupon: クーポンが出たところ / offer: 値札と特典）を付ける。
// 「受け取る」を待たずに進む auto（lib/full-access-treasure-receive.ts。2026-11-30 から確認ページだけ）では、coupon_received は
// 値下げの演出へ進んだ時点で送り、値下げの演出の間に戻った人の closed は場面が pricing になる。
type TreasureStep = "chest_opened" | "coupon_received" | "closed";
type TreasureStage = "chest" | "coupon" | "pricing" | "offer";

// 値札の画面の購入ボタンの文言（額は入れない）。2026-11-30〜12-09 は「完全版を購入する」だったが、
// 2026-12-09 本人の判断で「全ての機能をアンロック」に戻す（押す人が約半分になり、値札を見て買った割合も
// 少し下がっていたため。差は偶然の幅の内）。
const FULL_ACCESS_TREASURE_CTA_LABEL = {
  current: "完全版を購入する",
  refined: "全ての機能をアンロック",
} as const;

type Props = {
  ownerToken?: string;
  ctaSource?: string;
  returnTo?: "me" | "tako" | "aisho" | "unmei" | "hoshiyomi";
  surface?: "self" | "tako";
  variant?: "self" | "aisho";
  previewMode?: boolean;
  /** プレビュー用: 価格テストのどちらの群の値札を見せるか（未指定は従来の¥499）。 */
  previewArm?: JaFullAccessPriceArm;
  perkScreen?: FullAccessPerkScreen;
  /** 特典の見せ方（lib/full-access-treasure-layout.ts）。未指定は本番と同じ spill。stack は確認ページ用。 */
  layout?: FullAccessTreasureLayout;
  /** 特典が並び終わったあとの動き（lib/full-access-treasure-motion.ts）。未指定は本番と同じ off。on は確認ページ用。 */
  motion?: FullAccessTreasureMotion;
  /** クーポンが出たあとの進み方（lib/full-access-treasure-receive.ts）。未指定は本番と同じ tap（「受け取る」を押す）。auto は確認ページ用。 */
  receive?: FullAccessTreasureReceive;
  /** 鍵つきの友達タブから開いたとき、その友達の呼び名（例「ゆかさん」）。先頭の特典の説明に使う。 */
  friendName?: string;
  /** ページ末尾に置いた宝箱を押して開いたとき。閉じた宝箱で待たず、開くところから始める。 */
  startOpening?: boolean;
  priceState?: FullAccessQuoteState;
  /** 見本表示専用: 購入ボタンの文言を見比べる（未指定は本番と同じ）。 */
  ctaLabel?: string;
  /** 見本表示専用: 値札の画面の文言を見比べる（未指定は本番と同じ）。 */
  copy?: FullAccessTreasureCopy;
  /** 信頼の1行を出すか（A/B の群。lib/full-access-trust-note.ts）。未指定は show。 */
  trustNote?: FullAccessTrustNote;
  /** クーポンを渡す演出。 */
  reveal?: FullAccessReveal;
  /**
   * 特典ルーレットの盤（A/B の群。lib/full-access-roulette-test.ts）。current は今の盤（押すと決まった時間で止まる）。
   * polished は磨いた盤（2行の丸い太字の絵、押すと回り続け「ストップ」で止まる）。未指定は current。
   */
  rouletteStyle?: FullAccessRouletteStyle;
  /**
   * 閉じたとき。宝箱を開けずに「閉じる」を押したときも、値札と特典を見たあと「あとで決める」を
   * 押したときも、課金カードは出さずに元のページへ戻す（2026-11-22 本人指示）。
   */
  onClose: () => void;
};

export function FullAccessTreasure({
  ownerToken,
  ctaSource,
  returnTo,
  surface,
  variant,
  previewMode = false,
  previewArm = "control",
  perkScreen = "refined",
  layout = FULL_ACCESS_TREASURE_LAYOUT,
  motion = FULL_ACCESS_TREASURE_MOTION,
  receive = FULL_ACCESS_TREASURE_RECEIVE,
  friendName,
  startOpening = false,
  priceState,
  ctaLabel = FULL_ACCESS_TREASURE_CTA_LABEL[perkScreen],
  copy,
  trustNote = "show",
  reveal = "treasure",
  rouletteStyle = "current",
  onClose,
}: Props) {
  // 宝箱は見積もりが日本円の完全版の額と分かってから開く（PaywallModal）ので、通常は見積もりから決まる。
  // 開いている間に額が変わらないよう、最初に決めた値札を使い続ける。
  const [priceOffer] = useState(() =>
    (previewMode ? null : jaFullAccessOfferForQuote(priceState?.quote)) ?? jaFullAccessOfferForArm(previewArm));
  // 盤の絵は ¥800 と ¥1,000 だけ。ほかの額のクーポンになったときは宝箱で渡す。
  const polishedRoulette = rouletteStyle === "polished" && priceOffer.couponAmount === 800;
  const rouletteWheelSrc = priceOffer.couponAmount === 1000
    ? ROULETTE_WHEEL_1000_SRC
    : polishedRoulette ? ROULETTE_WHEEL_800_POLISHED_SRC : ROULETTE_WHEEL_800_SRC;
  const effectiveReveal = reveal === "roulette" && (priceOffer.couponAmount === 800 || priceOffer.couponAmount === 1000)
    ? "roulette"
    : "treasure";
  // 同じタブで受け取り済みなら、宝箱を開け直させずに値札と特典から見せる。
  // ページ末尾の宝箱から来たときも、ルーレットは盤を見せてタップを待つ。
  const [startAt] = useState<"chest" | "opening" | "offer">(() =>
    (fullAccessCouponReceived() ? "offer" : startOpening && effectiveReveal === "treasure" ? "opening" : "chest"));
  const [offer] = useState(() =>
    fullAccessOffer(perkScreen, ctaSource, layout, motion, receive, surface, friendName, priceOffer.couponAmount, effectiveReveal, copy));
  const shownAt = useRef<number | null>(null);
  const offerShownAt = useRef<number | null>(null);
  const stage = useRef<TreasureStage>(startAt === "offer" ? "offer" : "chest");
  useEffect(() => {
    shownAt.current = performance.now();
  }, []);
  useEffect(() => {
    if (effectiveReveal === "roulette") preloadRouletteScene(rouletteWheelSrc);
  }, [effectiveReveal, rouletteWheelSrc]);

  // 受け口（DB）はイベント名の許可リストを持ち、知らない名前が1つでも混ざると同じ束の記録ごと捨てる。
  // そのため新しい名前は足さず、既存の paywall_plan_viewed に placement: "treasure" と step を付けて送る
  // （課金カードの3コース表示の記録は placement が inline / modal なので、混ざらない）。
  // paywall_viewed と同じく、同じタブ・同じページでは場面ごとに1回だけ送る。
  function trackStep(step: TreasureStep) {
    if (previewMode) return;
    const page = trackingPageFromPathname(window.location.pathname);
    const dedupKey = `torisetsu_treasure_step_${page}_${THREE_COURSE_PAYWALL_VERSION}_${step}`;
    try {
      if (window.sessionStorage.getItem(dedupKey)) return;
    } catch {
      /* sessionStorage 不可でも計測は試みる */
    }
    const now = performance.now();
    track("paywall_plan_viewed", {
      ownerToken: ownerToken ?? null,
      metadata: {
        page,
        variant: variant ?? "self",
        product: "full_access",
        paywall_version: THREE_COURSE_PAYWALL_VERSION,
        placement: "treasure",
        surface: surface ?? "self",
        source: normalizePaywallSource(ctaSource),
        treasure_layout: layout,
        treasure_motion: motion,
        treasure_receive: receive,
        treasure_reveal: effectiveReveal,
        // closed は track が足す locale を含めて最大20項目。終了済みの信頼行テストの群はほかの場面に残す。
        // 盤の群も closed には付けない（closed は上限の20項目。群は同じ人の paywall_viewed から分かる）。
        ...(step === "closed" ? {} : { trust_note: trustNote, roulette_style: rouletteStyle }),
        perk_screen: perkScreen,
        step,
        start: startAt,
        displayed_price_minor: priceOffer.saleAmount,
        displayed_coupon_minor: priceOffer.couponAmount,
        // 宝箱が出てからの時間。closed では、値札と特典の画面を見ていた時間も付ける。
        elapsed_ms: Math.round(now - (shownAt.current ?? now)),
        ...(step === "closed"
          ? {
              stage: stage.current,
              ...(offerShownAt.current !== null ? { offer_ms: Math.round(now - offerShownAt.current) } : {}),
            }
          : {}),
      },
    });
    try {
      window.sessionStorage.setItem(dedupKey, "1");
    } catch {
      /* noop */
    }
  }

  function closeWithStep() {
    trackStep("closed");
    onClose();
  }
  // 課金カードと同じ dedup キーで paywall_viewed を1回だけ送る（モーダルを開いた時点＝従来と同じ時点）。
  useEffect(() => {
    if (previewMode) return;
    const page = trackingPageFromPathname(window.location.pathname);
    const dedupKey = `torisetsu_paywall_viewed_${page}_${THREE_COURSE_PAYWALL_VERSION}_modal`;
    try {
      if (window.sessionStorage.getItem(dedupKey)) return;
    } catch {
      /* sessionStorage 不可でも計測は試みる */
    }
    track("paywall_viewed", {
      ownerToken: ownerToken ?? null,
      metadata: {
        page,
        variant: variant ?? "self",
        product: "full_access",
        paywall_version: THREE_COURSE_PAYWALL_VERSION,
        placement: "modal",
        surface: surface ?? "self",
        presentation: startAt === "offer" ? "treasure_offer" : "treasure",
        treasure_layout: layout,
        treasure_motion: motion,
        treasure_receive: receive,
        treasure_reveal: effectiveReveal,
        trust_note: trustNote,
        perk_screen: perkScreen,
        roulette_style: rouletteStyle,
        displayed_price_minor: priceOffer.saleAmount,
        displayed_coupon_minor: priceOffer.couponAmount,
      },
    });
    try {
      window.sessionStorage.setItem(dedupKey, "1");
    } catch {
      /* noop */
    }
  }, [effectiveReveal, layout, motion, ownerToken, perkScreen, previewMode, priceOffer, receive, rouletteStyle, startAt, surface, trustNote, variant]);

  return (
    <ResultUpgradeTreasure
      couponJpy={priceOffer.couponAmount}
      listPriceJpy={priceOffer.listAmount}
      priceJpy={priceOffer.saleAmount}
      offer={offer}
      startAt={startAt}
      {...(effectiveReveal === "roulette"
        ? {
            reveal: "roulette" as const,
            rouletteLandOn: 0,
            rouletteWheelSrc,
            // 結果アップグレード（5.2秒・7回転）より長く回して、ためを作る（2026-12-05 本人の指定「もう少し長く」）。
            // 2026-12-07 本人の指定「最後の方をもっとゆっくり長く」で 7秒・9回転 → 9.5秒・10回転にし、減速の曲線も
            // 終わりをなだらかにした。最後の1周は約4.5秒 → 約6.4秒、最後の1マスは約2.0秒 → 約2.9秒かけて止まる。
            rouletteSpinMs: 9500,
            rouletteSpinTurns: 10,
            rouletteSpinEasing: "cubic-bezier(0.1, 0.7, 0, 1)",
            rouletteLarge: true,
            rouletteFanfare: true,
            rouletteStopButton: polishedRoulette,
            rouletteNote: (
              <>※この特典ルーレットは、<strong>全員が大当たり（¥{priceOffer.couponAmount.toLocaleString("ja-JP")} OFF）</strong>になります</>
            ),
          }
        : {})}
      backLabel="戻る"
      // 課金カードの信頼行と同じ文言・同じ数字（無料診断の累計完了者数）。
      // 信頼の1行の出し分けは 2026-12-02 に終え、全員に出す（lib/full-access-trust-note.ts）。数字は無料診断の累計完了者数。
      trustNote={
        trustNote === "hide" || copy?.trust === false
          ? undefined
          : `${DIAGNOSIS_COUNT_SNAPSHOT}人以上のお客様から信頼されています`
      }
      // 2026-12-01〜12-06 は「買い切り（月額なし）・30日間の返金保証つき」だった。
      // 2026-12-07 本人の指示で「（月額なし）」を外す（ぱっと見で「月額」の字だけが目に入り、月額課金と勘違いされやすいため）。
      guaranteeNote={copy?.guarantee ?? "買い切り・30日間の返金保証つき"}
      purchaseCta={
        <FullAccessCta
          ownerToken={ownerToken}
          unauthHref="/diagnosis"
          locale="ja"
          source={ctaSource}
          returnTo={returnTo}
          product="full_access"
          paywallVersion={THREE_COURSE_PAYWALL_VERSION}
          placement="modal"
          previewMode={previewMode}
          priceState={priceState}
          // 紺と金の舞台の中でいちばん目に入るよう、エメラルドにする（2026-11-23 本人が色の見比べから選択）。
          accentColor="linear-gradient(180deg, #3FAE78 0%, #2E8A5B 100%)"
          shadowColor="#1F6441"
          // 買わずに戻ってきた人に、この画面をもう一度だけ出すために覚える（PaywallModal が拾う）。
          onCheckoutRedirect={() => rememberFullAccessCheckoutLeft(ctaSource)}
        >
          {ctaLabel}
        </FullAccessCta>
      }
      onChestOpened={() => {
        stage.current = "coupon";
        trackStep("chest_opened");
      }}
      onCouponReceived={() => {
        saveCouponReceived();
        stage.current = "pricing";
        trackStep("coupon_received");
      }}
      onOfferShown={() => {
        stage.current = "offer";
        offerShownAt.current = performance.now();
      }}
      onClose={closeWithStep}
      onDismiss={closeWithStep}
    />
  );
}
