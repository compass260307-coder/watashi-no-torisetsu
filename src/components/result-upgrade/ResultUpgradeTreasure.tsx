"use client";

import { isMotionReduced } from "@/lib/a11y-style";
import Image, { getImageProps } from "next/image";
import { memo, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import styles from "./ResultUpgradeTreasure.module.css";

// intro: 宝箱が落ちてくる / idle: タップ待ち / charging: 震えてためる / open: クーポンが出る
// pricing: クーポンが値札に貼りつき ¥1,398 が ¥899 になる / offer: 購入ボタンを出す / closing: 閉じる
type Phase = "intro" | "idle" | "charging" | "open" | "pricing" | "offer" | "closing";
type PriceStep = "tag" | "sticker" | "strike" | "counting" | "landed";

const INTRO_MS = 950;
const CHARGE_MS = 800;
// ページの宝箱（小窓）から全画面へ広がる時間。
const CARD_EXPAND_MS = 520;
// ページの宝箱から開いたとき、押してから宝箱が開くまでの時間。全画面に広がって「プレゼント」の見出しを
// 見せ、震えがだんだん強まってから開く。押してすぐクーポンが出ると、開ける楽しみの前に
// 「課金の話か」と受け取られるため、ためを長くとる（2026-11-27 本人指摘）。
const CARD_OPEN_MS = 2100;
const CLOSE_MS = 320;
// ルーレット (reveal="roulette"): タップしてから止まるまで。最後はゆっくり止まり、止まってから少し間をおいて「大当たり！」を出す。
const SPIN_MS = 5200;
const SPIN_TURNS = 7;
const SPIN_SETTLE_MS = 450;
// 当たりを見せる間を足す。CSSの表示と自動受け取りに同じ時間を使う。
const ROULETTE_FANFARE_HOLD_MS = 1250;
// 止めるボタンつきのルーレット（rouletteStopButton）。押すと回り始め、「ストップ」を押すと減速して止まる。
// 回り始めは少しずつ速くなり、そのあと一定の速さで、押されるまで回り続ける（自分では止まらない。2026-12-11 本人の指定）。
// 押してから止まるまでは 6秒・3周と少し（2026-12-11 本人の指定「もう少し長く」で 4秒・2周から延ばした）。
const FREE_SPIN_UP_MS = 900;
const FREE_SPIN_TURN_MS = 500;
const STOP_SPIN_MS = 6000;
const STOP_EXTRA_TURNS = 3;
export const ROULETTE_WHEEL_SRC = "/result-upgrade/roulette-wheel-150.webp";
// 完全版の特典ルーレットの盤（2026-12-07 に文字を大きく描き直した。¥800 と ¥1,000 は大当たりの額だけが違う同じ絵）。
// 大当たり（0番）の位置は ROULETTE_SEGMENTS と同じ。ほかの区画は真上から時計回りに
// ¥100 OFF・OFFなし・¥300 OFF・¥50 OFF・¥500 OFF・OFFなし・¥200 OFF（絵だけで、止まるのは常に大当たり）。
// 描き直す前の盤（roulette-wheel-full-access.webp）とはファイル名を分け、古い絵がキャッシュから出ないようにしている。
export const ROULETTE_WHEEL_800_SRC = "/result-upgrade/roulette-wheel-full-access-800.webp";
// 磨いた盤（2026-12-11）。金額と OFF を2行の丸い太字にし、左右の「OFFなし」を区画の中央にそろえた。並びと色は同じ。
export const ROULETTE_WHEEL_800_POLISHED_SRC = "/result-upgrade/roulette-wheel-full-access-800-v3.webp";
export const ROULETTE_WHEEL_1000_SRC = "/result-upgrade/roulette-wheel-full-access-1000.webp";
export const ROULETTE_POINTER_SRC = "/result-upgrade/roulette-pointer.webp";
// 盤の8つの区画 (真上から時計回り)。0 が大当たり。絵 (roulette-wheel-150.webp) の並びとそろえる。
export const ROULETTE_SEGMENTS = [499, 0, 150, 0, 150, 0, 150, 0] as const;
// 値下げ演出の時刻（受け取るを押してからのミリ秒）。
const STICKER_AT = 520;
const STRIKE_AT = 820;
const COUNT_AT = 1320;
const COUNT_MS = 1050;
const OFFER_AFTER_LAND_MS = 650;
// spill では、下がった値段を値札の上でしっかり見せてから、数字を上へ移す。
const SPILL_OFFER_AFTER_LAND_MS = 1500;
// 「受け取る」を待たずに進むとき（autoReceive）、宝箱が開いてから値下げの演出へ進むまでの時間。
// クーポンが浮かび上がって止まり（約1.4秒）、見出しが出てから（約1.6秒）、1秒弱見せる。
const AUTO_RECEIVE_MS = 2400;
// 特典が飛び出す演出の時刻（値札と購入ボタンの画面になってからのミリ秒）。値札が上へ移るのを待って、
// 先頭（その人が開けようとしたもの）を少し長く見せてから、残りを続けて出す。
const SPILL_FIRST_AT = 1050;
const SPILL_HERO_HOLD_MS = 600;
const SPILL_GAP_MS = 280;
// 最後の特典が並んでから、並び終わりの合図（購入ボタンの光）が済むまでの時間。このあと、続けて出す小さな動きを始める。
const SPILL_SETTLE_MS = 1700;
function spillAt(index: number): number {
  return SPILL_FIRST_AT + (index === 0 ? 0 : SPILL_HERO_HOLD_MS + (index - 1) * SPILL_GAP_MS);
}

// 羊毛フェルトの絵。閉じた宝箱と開いた宝箱は、同じ位置・同じ大きさに重なるよう切り出してある。
const CHEST_CLOSED_SRC = "/result-upgrade/treasure-closed.webp";
const CHEST_OPEN_SRC = "/result-upgrade/treasure-open.webp";
const ALICE_SRC = "/result-upgrade/alice-cheer.webp";
const ROOM_SRC = "/result-upgrade/treasure-room.webp";
// 横長の画面（PC・タブレット横）で使う、同じ書斎を左右に広げた絵（2399x1599）。中央の900px幅は ROOM_SRC と同じ絵・同じ位置。
export const ROOM_WIDE_SRC = "/result-upgrade/treasure-room-wide.webp";
/** 横長の書斎を使う画面の条件（CSS の @media と同じ）。 */
export const ROOM_WIDE_MEDIA = "(min-aspect-ratio: 7 / 10)";
const HEART_SRC = "/decorations/heart-pink.webp";
const FLOWER_SRC = "/decorations/flower-yellow.webp";
// クーポン券は文字ごと刺しゅうで描いた絵（「完全版購入者さま限定」「¥499 OFF」「結果アップグレードに使えます」）。
// クーポン額を変えるときは、この絵も作り直す（scripts/result-upgrade-web-questions-test.mjs で額を確認している）。
const COUPON_SRC = "/result-upgrade/coupon-ticket-embroidered.webp";
// 2026-12-11〜 日本語Webの宝箱と値札で使う「¥1,299 OFF」の券（上の券をもとに ChatGPT で金額だけ描き替え）。
// 特典ルーレットは盤の絵が ¥499 のため、上の ¥499 の券のまま。
const COUPON_1299_SRC = "/result-upgrade/coupon-ticket-embroidered-1299.webp";
/** クーポンの額に合う券の絵。¥1,299 のときだけ新しい券、それ以外（¥499）は従来の券。 */
function couponSrcFor(couponJpy: number) {
  return couponJpy === 1299 ? COUPON_1299_SRC : COUPON_SRC;
}
const PRICE_TAG_SRC = "/result-upgrade/price-tag.webp";

// ¥899 で手に入る特典。購入カード・商品説明と同じ内容を、絵つきのスライドで見せる。
// 特典①の絵は、サイトのうさぎ（アテンダント）を答えに合わせて変身させた見本。
const BENEFIT_ROTATE_MS = 3200;
const BENEFIT_BEFORE_SRC = "/characters/cut/rabbit_N.webp";

export type TreasureBenefit = {
  label: string;
  title: string;
  /** 小さく並べるときの短い名前（benefitStyle: "spill" の一覧）。省略時は title。 */
  short?: string;
  body: string;
  /** 一覧の先頭の横長カードに出す短い説明（benefitStyle: "spill"）。省略時は body。 */
  shortBody?: string;
  image: string;
  /** 元のうさぎ → 変身後の絵を並べる（結果アップグレードの専用キャラクター）。 */
  beforeAfter?: boolean;
  /** 実際の画面の見本。角丸の枠に上から切り取って「見本」を付ける。 */
  screenshot?: boolean;
};

/** 宝箱の演出で、商品ごとに変える文言・絵。 */
export type TreasureOffer = {
  dialogLabel: string;
  /** 宝箱の上の案内（2行）。 */
  lead: readonly [string, string];
  couponSrc: string;
  couponLabel: (couponJpy: number) => string;
  /** 値札から特典スライドへ移ったときに読み上げる説明。 */
  offerSummary: (priceJpy: number, benefitCount: number) => string;
  benefits: readonly TreasureBenefit[];
  /**
   * deck: 回るカード（既定） /
   * stack: 先頭の特典（その人が開けようとしたもの）を1枚だけ先に見せ、そこへ残りが加わって合計額を出してから、回るカードへ。 /
   * spill: クーポンで値段が下がったあと、宝箱から特典が1つずつ飛び出して値札の下の一覧に並ぶ。押すと1枚ずつ大きく見られる。
   */
  benefitStyle?: "deck" | "stack" | "spill";
  /** 完全版の値札で、見出しと10個の特典を直した画面にする。既定は従来の画面。 */
  refinedShelf?: boolean;
  /**
   * refinedShelf のとき、特典の数によらず「クーポン適用で◯つの特典が ／ 大きな値段」の見出しにする。
   * 省略時は従来どおり、特典が10個のときだけ（完全版）。結果アップグレード（5つ）で使う。
   */
  introHead?: boolean;
  /**
   * spill で特典が並び終わったあとの動き（購入ボタンが一度光る・カードが順に光る・浮く・値段の星）を出すか。
   * false にすると、並んだらそのまま止まる。既定は true。
   */
  settledMotion?: boolean;
  /** false にすると、特典カードを自動では回さない（指で動かす・タップで次へ、だけにする）。既定は true。 */
  autoRotate?: boolean;
  /**
   * true にすると、クーポンが出たあと「受け取る」ボタンを出さず、少し見せてからそのまま値下げの演出へ進む。
   * 自分で進めたわけではないので、値下げの演出の間も戻るボタン（backLabel を指定したとき）を出したままにする。既定は false。
   */
  autoReceive?: boolean;
  /**
   * 値札の中の値段の並べ方。"row" は、もとの値段（小さく・取り消し線）と支払う値段（大きく）を横一列に並べる。
   * 省略時は従来どおり、もとの値段を左上に小さく置く。
   */
  priceLayout?: "row";
};

const BENEFITS: readonly TreasureBenefit[] = [
  {
    label: "特典①",
    title: "世界に一体だけのキャラクター",
    body: "あなたの答えをもとに、表情・服装・小物・背景まで仕立てたキャラクターが生まれます",
    image: "/result-upgrade/benefit-character.webp",
    beforeAfter: true,
  },
  {
    label: "特典②",
    title: "あなただけのタイプ名",
    body: "元のタイプ名に、あなたらしさを表す言葉をそえた専用の名前がつきます",
    image: "/result-upgrade/benefit-type-name.webp",
  },
  {
    label: "特典③",
    title: "自己診断の結果が、まるごとあなた専用に",
    body: "冒頭文から恋愛・仕事・日常の章まで、あなたの答えをもとに書き直します",
    image: "/result-upgrade/benefit-book.webp",
  },
  {
    label: "特典④",
    title: "LINEでAliceと対話できる",
    body: "完成したキャラクターと結果を知っているAliceに、今の悩みをLINEで相談できます",
    image: "/result-upgrade/benefit-line-chat.webp",
  },
  {
    label: "特典⑤",
    title: "LINEでAliceに恋愛占い",
    body: "タロットや四柱推命で、気になる相手との相性などをAliceが占います",
    image: "/result-upgrade/benefit-love-reading.webp",
  },
];

/** 完全版購入者向けの結果アップグレード（¥899）。 */
export const RESULT_UPGRADE_TREASURE_OFFER: TreasureOffer = {
  dialogLabel: "完全版購入者さまへのプレゼント",
  lead: ["完全版を買ってくれた", "あなたへのプレゼント"],
  couponSrc: COUPON_1299_SRC,
  couponLabel: (couponJpy) => `完全版購入者さま限定 ¥${couponJpy.toLocaleString("ja-JP")} OFFクーポン`,
  offerSummary: (priceJpy, count) => `クーポンを使うと ${priceJpy.toLocaleString("ja-JP")}円で、次の${count}つの特典が手に入ります。`,
  benefits: BENEFITS,
  // 2026-12-11 本人の判断: 値札の絵は上へ移りながら消え、完全版の今の本番（refined）と同じ
  // 「クーポン適用で5つの特典が ／ ¥899」の金の見出しに替わる。特典は従来どおり回るカード（deck）のまま。
  refinedShelf: true,
  introHead: true,
  priceLayout: "row",
};

/** 特典ルーレット (reveal="roulette") で、完全版を購入した人に見せるとき。クーポン券は宝箱と同じ。 */
export const RESULT_UPGRADE_ROULETTE_OFFER: TreasureOffer = {
  ...RESULT_UPGRADE_TREASURE_OFFER,
  dialogLabel: "完全版購入者さまへの特典ルーレット",
  couponSrc: COUPON_SRC,
  lead: ["完全版を買ってくれた", "あなたへの特典ルーレット"],
};

// 絵ごとの sizes（ブラウザが取りにいく絵の幅を決める）。先読みと表示で同じ絵を取るよう、ここの値を両方で使う。
// 舞台は画面の高さに合わせて決まる（幅は高さの約56%）ので、舞台の中の絵は vh で指定する。
// 画素が3倍の画面（最近のスマホ）では、表示の2倍ぶんの幅の絵を取る。フェルトの絵は細部が柔らかく、
// 3倍ぶん（約2倍の重さ）を取っても見た目が変わらないため。条件が分からない古いブラウザは、うしろの実寸の指定を使う。
const DENSE = "(min-resolution: 2.5dppx)";
const ROOM_SIZES = `${DENSE} 32vh, 57vh`;
// 横長の画面の左右に敷く、ぼかした背景。ぼかすので小さな絵で足りる。
const ROOM_BLUR_SIZES = "256px";
// 横長の書斎は、画面の高さの約1.5倍の幅になる。ページ末尾の宝箱の小窓（PC幅）も同じ指定で同じ絵を取り、2回読み込まない。
export const ROOM_WIDE_SIZES = `${DENSE} 85vh, 150vh`;
const CHEST_SIZES = `${DENSE} 21vh, 31vh`;
const ALICE_SIZES = "(max-width: 520px) 28vw, 140px";
const PRICE_TAG_SIZES = `${DENSE} and (max-width: 520px) 59vw, (max-width: 520px) 88vw, 360px`;
const COUPON_SIZES = `${DENSE} and (max-width: 520px) 56vw, (max-width: 520px) 84vw, 330px`;
// 特典カードの絵は、積み重ねるときも1枚ずつ見せるときも、枠の中で約200px以下に収まる。
// どちらも同じ指定にして、同じ絵を2通りの幅で取らないようにする。
const BENEFIT_SIZES = `${DENSE} 128px, 200px`;

// 先読みした絵。捨てられないよう持っておく。
const warmedImages = new Map<string, HTMLImageElement>();

/** 画面に出す前に絵を読み込んでおく。<Image> が取るのと同じ絵（同じ幅）を取る。 */
function warmImage(src: string, sizes: string, urgency: "high" | "low" = "low") {
  if (typeof window === "undefined") return;
  const key = `${src}|${sizes}`;
  if (warmedImages.has(key)) return;
  const { props } = getImageProps({ src, alt: "", fill: true, sizes });
  const image = new window.Image();
  image.decoding = "async";
  image.fetchPriority = urgency;
  // sizes を先に入れてから srcset を入れる（順が逆だと、幅が決まる前に取りにいく）。
  if (props.sizes) image.sizes = props.sizes;
  if (props.srcSet) image.srcset = props.srcSet;
  image.src = props.src;
  warmedImages.set(key, image);
}

function warmRawImage(src: string) {
  if (typeof window === "undefined" || warmedImages.has(src)) return;
  const image = new window.Image();
  image.decoding = "async";
  image.fetchPriority = "low";
  image.src = src;
  warmedImages.set(src, image);
}

/** 特典ルーレットの最初の場面の絵（書斎・盤・針・Alice）を、7問の答えを準備している間に読み込んでおく。 */
export function preloadRouletteScene(wheelSrc = ROULETTE_WHEEL_SRC) {
  if (typeof window !== "undefined" && window.matchMedia?.(ROOM_WIDE_MEDIA).matches) {
    warmImage(ROOM_WIDE_SRC, ROOM_WIDE_SIZES);
  } else {
    warmImage(ROOM_SRC, ROOM_SIZES);
  }
  warmImage(wheelSrc, CHEST_SIZES);
  warmImage(ROULETTE_POINTER_SRC, "60px");
  warmImage(ALICE_SRC, ALICE_SIZES);
}

/** 宝箱を開けたあとの場面の絵（開いた宝箱・クーポン・値札・数字・特典）を、宝箱を見ている間に読み込んでおく。 */
function preloadTreasureOffer(offer: TreasureOffer) {
  warmImage(CHEST_OPEN_SRC, CHEST_SIZES, "high");
  warmImage(offer.couponSrc, COUPON_SIZES);
  warmImage(PRICE_TAG_SRC, PRICE_TAG_SIZES);
  for (const name of GLYPHS) warmRawImage(`/result-upgrade/digits/${name}.webp`);
  for (const benefit of offer.benefits) {
    if (!benefit.beforeAfter && !benefit.screenshot) warmImage(benefit.image, BENEFIT_SIZES);
  }
}

// 刺しゅうの数字（0〜9・¥・カンマ）を1文字ずつ切り出した絵。並べて金額を表示する。
const GLYPHS = ["yen", "comma", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;
function glyphSrc(char: string): string {
  const name = char === "¥" ? "yen" : char === "," ? "comma" : char;
  return `/result-upgrade/digits/${name}.webp`;
}

const SPARKLES = [
  { dx: "-150px", dy: "-110px", rot: "160deg", size: "26px", delay: "0ms" },
  { dx: "140px", dy: "-130px", rot: "-140deg", size: "30px", delay: "40ms" },
  { dx: "-60px", dy: "-190px", rot: "220deg", size: "20px", delay: "80ms" },
  { dx: "70px", dy: "-200px", rot: "-200deg", size: "22px", delay: "20ms" },
  { dx: "-190px", dy: "-30px", rot: "120deg", size: "18px", delay: "120ms" },
  { dx: "185px", dy: "-40px", rot: "-160deg", size: "20px", delay: "60ms" },
  { dx: "0px", dy: "-230px", rot: "180deg", size: "28px", delay: "100ms" },
  { dx: "-120px", dy: "-220px", rot: "260deg", size: "16px", delay: "160ms" },
  { dx: "120px", dy: "-235px", rot: "-240deg", size: "16px", delay: "140ms" },
  { dx: "30px", dy: "-140px", rot: "140deg", size: "18px", delay: "220ms" },
] as const;

// 針の先から扇状に広げる。移動距離と大きさは盤の幅を基準にし、画面が変わっても同じ形に見せる。
const JACKPOT_STAR_WAVES = [
  {
    delay: "150ms",
    duration: "1100ms",
    stars: [
      [-42, -9, 5], [-38, -23, 7], [-28, -33, 5], [-17, -40, 8], [-8, -30, 5],
      [2, -44, 7], [11, -35, 5], [20, -42, 6], [29, -28, 8], [39, -20, 6], [44, -7, 5],
    ],
  },
  {
    delay: "900ms",
    duration: "850ms",
    stars: [[-29, -13, 4], [-16, -26, 5], [0, -32, 4], [16, -24, 5], [31, -14, 4]],
  },
] as const;

// 舞い落ちるフェルトの飾り。位置・速さ・揺れは固定値にして、毎回同じ見た目にする（乱数を使わない）。
const CONFETTI_KINDS = ["heart", "star", "flower", "star"] as const;
function makeConfetti(fanfare: boolean) {
  return Array.from({ length: fanfare ? 60 : 28 }, (_, index) => ({
    kind: CONFETTI_KINDS[index % CONFETTI_KINDS.length],
    x: `${(index * 37) % 100}%`,
    size: `${18 + (index % 4) * 6}px`,
    duration: `${fanfare ? 5 + ((index * 7) % 11) / 10 : 3 + ((index * 7) % 10) / 8}s`,
    delay: `${(index % 9) * 90}ms`,
    drift: `${((index * 53) % 140) - 70}px`,
    rot: `${((index * 97) % 300) - 150}deg`,
  }));
}
const CONFETTI = makeConfetti(false);
const FANFARE_CONFETTI = makeConfetti(true);

const noopSubscribe = () => () => {};

// サーバー描画では document が無いため、ブラウザで表示されてから全画面の演出を出す。
function useIsClient(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

function prefersReducedMotion(): boolean {
  return isMotionReduced();
}

type Props = {
  couponJpy: number;
  /** 通常価格（取り消し線を引く値段）と、クーポン適用後の支払額。 */
  listPriceJpy: number;
  priceJpy: number;
  /** 最後に出す購入ボタン（押すと決済画面へ進む）。 */
  purchaseCta: ReactNode;
  /** 宝箱を押して開けたとき（進み具合の計測用）。 */
  onChestOpened?: () => void;
  /** 「受け取る」を押してクーポンを受け取ったとき。 */
  onCouponReceived: () => void;
  /** 受け取ったあと「あとで決める」で閉じたとき。 */
  onClose: () => void;
  /** 宝箱を開けずに閉じたとき。チャットからもう一度開ける。 */
  onDismiss: () => void;
  /** 商品ごとの文言・絵。省略時は結果アップグレード。 */
  offer?: TreasureOffer;
  /**
   * "offer": クーポンを受け取り済みの人に、値札と特典から見せる。
   * "opening": ページに置いた宝箱を押して開いたとき。閉じた宝箱で待たず、震えて開くところから始める。
   */
  startAt?: "chest" | "opening" | "offer";
  /** 宝箱を開ける（ルーレットを回す）前に閉じるボタンの文言。未指定は「あとで開ける」（ルーレットは「あとで回す」）。 */
  dismissLabel?: string;
  /** 値札と特典を見せたとき（課金カードの表示計測用）。 */
  onOfferShown?: () => void;
  /**
   * 指定すると、左上に戻るボタン（矢印だけの小さな丸。この文言は読み上げ用）をどの場面でも出し、購入ボタンの下の「あとで決める」は出さない。
   * 宝箱を開ける前・クーポンを受け取る前は onDismiss、値札と特典の画面では onClose を呼ぶ。
   */
  backLabel?: string;
  /** 購入ボタンの下、返金保証の行の次に出す一言（例: 「◯人以上のお客様から信頼されています」）。 */
  trustNote?: string;
  /** 購入ボタンのすぐ下の行。未指定は「買い切り・30日間の返金保証つき」。 */
  guaranteeNote?: string;
  /**
   * クーポンを渡す見せ方。"chest" (既定) は宝箱を開ける。"roulette" は同じ場面で特典ルーレットを回し、
   * rouletteLandOn の区画 (ROULETTE_SEGMENTS の番号) に止める。止まったあとは宝箱と同じ流れ (クーポン → 値札 → 特典)。
   */
  reveal?: "chest" | "roulette";
  rouletteLandOn?: number;
  rouletteWheelSrc?: string;
  /** ルーレットが回る時間（ミリ秒）と回転数。未指定は結果アップグレードと同じ（SPIN_MS・SPIN_TURNS）。 */
  rouletteSpinMs?: number;
  rouletteSpinTurns?: number;
  /** ルーレットの減速の曲線（CSSの transition-timing-function）。未指定は .wheel の既定（結果アップグレードと同じ）。 */
  rouletteSpinEasing?: string;
  /** 盤を大きく出す（完全版の特典ルーレット）。未指定は結果アップグレードと同じ大きさ。 */
  rouletteLarge?: boolean;
  /** 完全版の当たりを見せてからクーポンを出す。 */
  rouletteFanfare?: boolean;
  /** ルーレットの下に出す注釈 (例: 完全版を購入した方は全員大当たり)。 */
  rouletteNote?: ReactNode;
  /** ルーレットを押すと回り続け、「ストップ」ボタン（または盤）を押すと止まる。未指定は押すと決まった時間で止まる。 */
  rouletteStopButton?: boolean;
};

/**
 * 完全版購入者向けのクーポンを、Aliceの星空の書斎で宝箱から受け取る全画面演出（日本語Webの結果アップグレード）。
 * クーポンは購入者全員に同じ金額で付くため、抽選や期限があるようには見せない。
 */
export function ResultUpgradeTreasure({
  couponJpy,
  listPriceJpy,
  priceJpy,
  purchaseCta,
  onChestOpened,
  onCouponReceived,
  onClose,
  onDismiss,
  offer = RESULT_UPGRADE_TREASURE_OFFER,
  startAt = "chest",
  dismissLabel,
  onOfferShown,
  backLabel,
  trustNote,
  guaranteeNote = "買い切り・30日間の返金保証つき",
  reveal = "chest",
  rouletteLandOn = 0,
  rouletteWheelSrc = ROULETTE_WHEEL_SRC,
  rouletteSpinMs = SPIN_MS,
  rouletteSpinTurns = SPIN_TURNS,
  rouletteSpinEasing,
  rouletteLarge = false,
  rouletteFanfare = false,
  rouletteNote,
  rouletteStopButton = false,
}: Props) {
  const roulette = reveal === "roulette";
  const [freeSpin, setFreeSpin] = useState(false);
  const freeSpinRef = useRef(false);
  const [spinAngle, setSpinAngle] = useState(0);
  const wheelRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<HTMLDivElement>(null);
  const [reducedMotion] = useState(prefersReducedMotion);
  const fanfare = roulette && rouletteFanfare && startAt !== "offer";
  const fanfareMotion = fanfare && !reducedMotion;
  const revealHoldMs = fanfareMotion ? ROULETTE_FANFARE_HOLD_MS : 0;
  const [phase, setPhase] = useState<Phase>(
    startAt === "offer" ? "offer"
      : startAt === "opening" ? (reducedMotion ? "open" : "charging")
        : reducedMotion ? "idle" : "intro");
  const [priceStep, setPriceStep] = useState<PriceStep>(startAt === "offer" ? "landed" : "tag");
  const onOfferShownRef = useRef(onOfferShown);
  const offerShown = phase === "offer";
  const spillStyle = offer.benefitStyle === "spill";
  // 値札の絵が上へ消え、金の数字の見出しに替わるか。spill（完全版）と、introHead の回るカード（結果アップグレード）。
  const headStyle = spillStyle || (offer.introHead ?? false);
  const settledMotion = offer.settledMotion ?? true;
  const autoReceive = offer.autoReceive ?? false;
  const benefitCount = offer.benefits.length;
  const refinedShelf = offer.refinedShelf ?? false;
  const arrowHead = refinedShelf && (benefitCount === 10 || (offer.introHead ?? false));
  // 一覧に並んだ特典の数（spill）。
  const [spilled, setSpilled] = useState(startAt === "offer" ? benefitCount : 0);
  // 一覧から押して大きく見ている特典（何番目か）。見ていないときは null。
  const [detail, setDetail] = useState<number | null>(null);
  // 値下げが終わったら、値札の上の支払額の数字がそのまま値札を離れ、金色に変わりながら上の定位置へ移る。
  // 値札の数字がいた場所と大きさを測り、そこから動かし始める（画面の大きさによって位置が違うため）。
  const tagPriceRef = useRef<HTMLDivElement>(null);
  const headPriceRef = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (!headStyle || !offerShown || startAt === "offer" || reducedMotion) return;
    const from = tagPriceRef.current?.getBoundingClientRect();
    const target = headPriceRef.current;
    if (!from || !target || from.height === 0) return;
    const to = target.getBoundingClientRect();
    if (to.height === 0) return;
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    const scale = from.height / to.height;
    const gold = window.getComputedStyle(target).filter;
    const animation = target.animate(
      [
        {
          transform: `translate(${dx}px, ${dy}px) scale(${scale})`,
          filter: "invert(0) sepia(0) saturate(1) hue-rotate(0deg) brightness(1) drop-shadow(0 3px 10px rgba(255, 196, 90, 0))",
          offset: 0,
        },
        {
          transform: `translate(${dx * 0.75}px, ${dy * 0.82}px) scale(${scale * 1.08})`,
          filter: gold,
          offset: 0.3,
        },
        { transform: "translate(0, 0) scale(1)", filter: gold, offset: 1 },
      ],
      { duration: 950, easing: "cubic-bezier(0.3, 0, 0.2, 1)", fill: "backwards" },
    );
    return () => animation.cancel();
  }, [headStyle, offerShown, startAt, reducedMotion]);

  // 値札と購入ボタンの画面になったら、宝箱から特典を1つずつ出して並べる。
  useEffect(() => {
    if (!spillStyle || !offerShown || startAt === "offer") return;
    if (reducedMotion) {
      const timer = window.setTimeout(() => setSpilled(benefitCount), 0);
      return () => window.clearTimeout(timer);
    }
    const pending: number[] = [];
    for (let i = 0; i < benefitCount; i++) {
      pending.push(window.setTimeout(() => {
        setSpilled((value) => Math.max(value, i + 1));
        try { navigator.vibrate?.(i === 0 ? 14 : 8); } catch { /* optional */ }
      }, spillAt(i)));
    }
    return () => pending.forEach((timer) => window.clearTimeout(timer));
  }, [spillStyle, offerShown, startAt, reducedMotion, benefitCount]);

  // 特典が並び終わり、最後の光も消えて落ち着いた状態。ここから、止まった画面にならないよう小さな動きを続ける
  // （カードが順に光る・浮く・値段の星。確認ページでは html の data-treasure-ambient で出すものを選べる）。
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!spillStyle || !settledMotion || !offerShown || reducedMotion || spilled < benefitCount) return;
    const timer = window.setTimeout(() => setSettled(true), startAt === "offer" ? 600 : SPILL_SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [spillStyle, settledMotion, offerShown, reducedMotion, spilled, benefitCount, startAt]);

  useEffect(() => {
    onOfferShownRef.current = onOfferShown;
  }, [onOfferShown]);

  useEffect(() => {
    if (offerShown) onOfferShownRef.current?.();
  }, [offerShown]);
  const overlayRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const receiveRef = useRef<HTMLButtonElement>(null);
  const laterRef = useRef<HTMLButtonElement>(null);
  const timers = useRef<number[]>([]);
  const onCouponReceivedRef = useRef(onCouponReceived);
  const onChestOpenedRef = useRef(onChestOpened);
  const onCloseRef = useRef(onClose);
  const onDismissRef = useRef(onDismiss);
  const phaseRef = useRef<Phase>(phase);
  const autoReceiveRef = useRef(autoReceive);
  const receiveLatest = useRef<() => void>(() => {});

  useEffect(() => {
    autoReceiveRef.current = autoReceive;
  }, [autoReceive]);

  // 「受け取る」を待たずに進むとき: クーポンを少し見せてから、押したときと同じ続きへ進む。
  // 待っている間に戻るで閉じたら、進まない（部品ごと消えるので、ここの後始末で止まる）。
  useEffect(() => {
    receiveLatest.current = receive;
  });
  useEffect(() => {
    if (!autoReceive || phase !== "open") return;
    const timer = window.setTimeout(() => receiveLatest.current(), AUTO_RECEIVE_MS + revealHoldMs);
    return () => window.clearTimeout(timer);
  }, [autoReceive, phase, revealHoldMs]);

  useEffect(() => {
    onCouponReceivedRef.current = onCouponReceived;
    onChestOpenedRef.current = onChestOpened;
    onCloseRef.current = onClose;
    onDismissRef.current = onDismiss;
  }, [onCouponReceived, onChestOpened, onClose, onDismiss]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // 宝箱を見ている間に、このあとの場面の絵を読み込んでおく（クーポン・値札・特典が遅れて出ないように）。
  useEffect(() => {
    preloadTreasureOffer(offer);
  }, [offer]);

  // ルーレットが回っている間、盤の今の角度を毎フレーム読み、区画の境目 (45度ごと) を越えるたびに針を弾く。
  // 盤の減速に合わせて、カチカチの間隔も自然に開いていく。
  useEffect(() => {
    if (!roulette || phase !== "charging" || reducedMotion) return;
    const wheel = wheelRef.current;
    const pointer = pointerRef.current;
    if (!wheel || !pointer) return;
    let frame = 0;
    let last = 0;
    let turns = 0;
    let previousRaw = 0;
    let lastBoundary = 0;
    const tick = () => {
      const matrix = getComputedStyle(wheel).transform;
      if (matrix && matrix !== "none") {
        const values = matrix.slice(matrix.indexOf("(") + 1, -1).split(",").map(Number);
        let raw = (Math.atan2(values[1], values[0]) * 180) / Math.PI;
        if (raw < 0) raw += 360;
        if (raw + 180 < previousRaw) turns += 1;
        previousRaw = raw;
        // 区画の境目は 22.5度 + 45度ごと。
        const boundary = Math.floor((turns * 360 + raw + 22.5) / 45);
        if (boundary !== lastBoundary) {
          lastBoundary = boundary;
          const now = performance.now();
          if (now - last > 40) {
            last = now;
            pointer.animate(
              [
                { transform: "translateX(-50%) rotate(0deg)" },
                { transform: "translateX(-50%) rotate(-22deg)", offset: 0.35 },
                { transform: "translateX(-50%) rotate(0deg)" },
              ],
              { duration: 160, easing: "ease-out" },
            );
          }
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [roulette, phase, reducedMotion]);

  function later(callback: () => void, ms: number) {
    timers.current.push(window.setTimeout(callback, ms));
  }

  useEffect(() => {
    const pending = timers.current;
    if (startAt === "opening") {
      // ページの宝箱を押した時点で「開けた」。ここでは続きの、震えて開く動きだけを流す。
      onChestOpenedRef.current?.();
      if (!reducedMotion) {
        pending.push(window.setTimeout(() => {
          setPhase((current) => (current === "charging" ? "open" : current));
          try { navigator.vibrate?.([24, 40, 30]); } catch { /* optional */ }
        }, CARD_OPEN_MS));
      }
    } else if (!reducedMotion) {
      pending.push(window.setTimeout(() => setPhase((current) => (current === "intro" ? "idle" : current)), INTRO_MS));
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // 「受け取る」を待たずに進むときは、クーポンが出たところ・値下げの演出の間は戻るボタンと同じく閉じる。
      if (autoReceiveRef.current && (phaseRef.current === "open" || phaseRef.current === "pricing")) onDismissRef.current();
      else if (phaseRef.current === "open") receiveRef.current?.click();
      else if (phaseRef.current === "offer") laterRef.current?.click();
      else if (phaseRef.current === "idle" || phaseRef.current === "intro") onDismissRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      pending.forEach((timer) => window.clearTimeout(timer));
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [reducedMotion, startAt]);

  // ページに置いた宝箱（小窓）から開いたときは、その小窓がそのまま全画面へ広がるように見せる。
  // 小窓の中の絵は演出と同じ配置なので、舞台を小窓の位置・大きさから元の位置へ動かし、
  // 画面全体は小窓の形から外へ切り開く。目印（data-treasure-origin）が無ければ、ふつうに重ねて出す。
  const fromCard = startAt === "opening" && !reducedMotion;
  useLayoutEffect(() => {
    if (!fromCard) return;
    const overlay = overlayRef.current;
    const scene = sceneRef.current;
    const origin = document.querySelector<HTMLElement>("[data-treasure-origin]");
    const windowEl = origin?.parentElement;
    if (!overlay || !scene || !origin || !windowEl || typeof scene.animate !== "function") return;
    const to = scene.getBoundingClientRect();
    const from = origin.getBoundingClientRect();
    const frame = windowEl.getBoundingClientRect();
    if (to.width === 0 || from.width === 0) return;
    const timing: KeyframeAnimationOptions = { duration: CARD_EXPAND_MS, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };
    scene.style.transformOrigin = "0 0";
    const sceneMove = scene.animate(
      [
        { transform: `translate(calc(-50% + ${from.left - to.left}px), ${from.top - to.top}px) scale(${from.width / to.width})` },
        { transform: "translateX(-50%)" },
      ],
      timing,
    );
    const right = Math.max(0, window.innerWidth - frame.right);
    const bottom = Math.max(0, window.innerHeight - frame.bottom);
    const reveal = overlay.animate(
      [
        { clipPath: `inset(${Math.max(0, frame.top)}px ${right}px ${bottom}px ${Math.max(0, frame.left)}px round 24px)` },
        { clipPath: "inset(0px 0px 0px 0px round 0px)" },
      ],
      timing,
    );
    return () => {
      sceneMove.cancel();
      reveal.cancel();
    };
  }, [fromCard]);

  function openChest() {
    if (phase !== "idle" && phase !== "intro") return;
    onChestOpened?.();
    try { navigator.vibrate?.(18); } catch { /* optional */ }
    if (roulette && rouletteStopButton && !reducedMotion) {
      startFreeSpin();
      return;
    }
    if (roulette) {
      // 止める区画が真上の針の下に来る角度。区画の真ん中から少しだけずらして、毎回同じ止まり方にしない。
      const jitter = (Math.random() - 0.5) * 18;
      const target = 360 * (reducedMotion ? 1 : rouletteSpinTurns) - rouletteLandOn * 45 + jitter;
      setSpinAngle(target);
      if (reducedMotion) {
        setPhase("open");
        return;
      }
      setPhase("charging");
      later(() => {
        setPhase("open");
        try { navigator.vibrate?.([30, 50, 30, 50, 60]); } catch { /* optional */ }
      }, rouletteSpinMs + SPIN_SETTLE_MS);
      return;
    }
    if (reducedMotion) {
      setPhase("open");
      return;
    }
    setPhase("charging");
    later(() => {
      setPhase("open");
      try { navigator.vibrate?.([24, 40, 30]); } catch { /* optional */ }
    }, CHARGE_MS);
  }

  // 止めるボタンつき: 押されるまで回り続ける。
  function startFreeSpin() {
    const wheel = wheelRef.current;
    setPhase("charging");
    freeSpinRef.current = true;
    setFreeSpin(true);
    if (!wheel) return;
    const spinUp = wheel.animate(
      [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }],
      // 終わりの速さが一定の回転（1周 FREE_SPIN_TURN_MS）とほぼ同じになる曲線。
      { duration: FREE_SPIN_UP_MS, easing: "cubic-bezier(0.55, 0, 0.8, 0.6)" },
    );
    spinUp.onfinish = () => {
      if (!freeSpinRef.current) return;
      wheel.animate(
        [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }],
        { duration: FREE_SPIN_TURN_MS, iterations: Infinity, easing: "linear" },
      );
    };
  }

  // 「ストップ」: 今の角度から減速して、rouletteLandOn の区画を針の下に止める。
  function stopFreeSpin() {
    const wheel = wheelRef.current;
    if (!freeSpinRef.current || !wheel) return;
    freeSpinRef.current = false;
    setFreeSpin(false);
    vibrate(18);
    const matrix = getComputedStyle(wheel).transform;
    let current = 0;
    if (matrix && matrix !== "none") {
      const values = matrix.slice(matrix.indexOf("(") + 1, -1).split(",").map(Number);
      current = (Math.atan2(values[1], values[0]) * 180) / Math.PI;
      if (current < 0) current += 360;
    }
    wheel.getAnimations().forEach((animation) => animation.cancel());
    // 区画の真ん中から少しだけずらして、毎回同じ止まり方にしない。
    const jitter = (Math.random() - 0.5) * 18;
    const final = (((-rouletteLandOn * 45 + jitter) % 360) + 360) % 360;
    const delta = ((final - current) % 360 + 360) % 360 + 360 * STOP_EXTRA_TURNS;
    // 押した瞬間の速さから途切れずに減速するよう、曲線の出だしの傾きを今の速さに合わせる。
    const startSlope = (360 / FREE_SPIN_TURN_MS) * STOP_SPIN_MS / delta;
    const x1 = 0.12;
    const y1 = Math.min(0.95, startSlope * x1);
    wheel.animate(
      [{ transform: `rotate(${current}deg)` }, { transform: `rotate(${current + delta}deg)` }],
      { duration: STOP_SPIN_MS, easing: `cubic-bezier(${x1}, ${y1.toFixed(3)}, 0.22, 1)`, fill: "forwards" },
    );
    later(() => {
      setPhase("open");
      vibrate([30, 50, 30, 50, 60]);
    }, STOP_SPIN_MS + SPIN_SETTLE_MS);
  }

  function vibrate(pattern: number | number[]) {
    try { navigator.vibrate?.(pattern); } catch { /* optional */ }
  }

  // 数字が支払額まで数え終わったとき（数えるのは CountingPrice。数えている間は、この部品を描き直さない）。
  function priceLanded() {
    setPriceStep("landed");
    vibrate([20, 50, 36]);
    later(() => setPhase("offer"), spillStyle ? SPILL_OFFER_AFTER_LAND_MS : OFFER_AFTER_LAND_MS);
  }

  // 受け取る: クーポンが値札に貼りつき、通常価格に取り消し線が引かれ、支払額まで数えて止まる。
  function receive() {
    if (phase !== "open") return;
    // Escapeで押した場合も、クーポンが出る前に当たりの演出を飛ばさない。
    if (fanfareMotion && !autoReceive && receiveRef.current &&
        getComputedStyle(receiveRef.current).visibility === "hidden") return;
    onCouponReceivedRef.current();
    if (reducedMotion) {
      setPriceStep("landed");
      setPhase("offer");
      return;
    }
    setPhase("pricing");
    setPriceStep("tag");
    later(() => { setPriceStep("sticker"); vibrate(14); }, STICKER_AT);
    later(() => setPriceStep("strike"), STRIKE_AT);
    later(() => setPriceStep("counting"), COUNT_AT);
  }

  function closeLater() {
    if (phase === "closing") return;
    if (reducedMotion) {
      onCloseRef.current();
      return;
    }
    setPhase("closing");
    later(() => onCloseRef.current(), CLOSE_MS);
  }

  const isClient = useIsClient();
  if (!isClient) return null;

  const opened = phase === "open" || phase === "pricing" || phase === "offer" || phase === "closing";
  const pricing = phase === "pricing" || phase === "offer" || phase === "closing";
  const stuck = priceStep !== "tag";
  const struck = priceStep === "strike" || priceStep === "counting" || priceStep === "landed";
  const counting = priceStep === "counting" || priceStep === "landed";
  const landed = priceStep === "landed";
  const offerPhase = phase === "offer" || phase === "closing";
  // 特典が宝箱から出ている間は、宝箱とAliceを見せたままにする。
  const spilling = spillStyle && offerPhase && spilled < benefitCount;
  // 特典が並び終わったら、購入ボタンを一度だけ光らせて、目をボタンへ送る（値札から始めるとき・動きを減らす設定では出さない）。
  const ambient = spillStyle && offerPhase && settled && detail === null && phase !== "closing";
  const ctaShine = spillStyle && settledMotion && offerPhase && spilled >= benefitCount && startAt !== "offer" && !reducedMotion;
  const chestMotion =
    phase === "intro" ? styles.dropIn
      : phase === "idle" ? styles.idle
        : phase === "charging" ? (startAt === "opening" ? styles.chargingLong : styles.charging)
          : styles.opened;

  return createPortal(
    <div
      ref={overlayRef}
      className={`${styles.overlay} ${fromCard ? styles.overlayFromCard : ""} ${phase === "closing" ? styles.closing : ""} ${fanfareMotion ? styles.rouletteFanfare : ""}`}
      style={fanfareMotion ? { "--reveal-hold": `${revealHoldMs}ms` } as CSSProperties : undefined}
      role="dialog"
      aria-modal="true"
      aria-label={offer.dialogLabel}
    >
      {backLabel ? (
        (phase === "intro" || phase === "idle" || phase === "open" || phase === "offer" || (autoReceive && phase === "pricing")) && (
          <button
            ref={phase === "offer" ? laterRef : undefined}
            type="button"
            className={styles.back}
            aria-label={backLabel}
            onClick={() => (phase === "offer" ? closeLater() : onDismissRef.current())}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
        )
      ) : !opened && (
        <button type="button" className={styles.close} onClick={() => onDismissRef.current()}>
          {dismissLabel ?? (roulette ? "あとで回す" : "あとで開ける")}
        </button>
      )}
      <div className={styles.sceneBlur} aria-hidden="true">
        <Image src={ROOM_SRC} alt="" fill sizes={ROOM_BLUR_SIZES} />
      </div>
      <div ref={sceneRef} className={styles.scene}>
      {/* 横長の画面だけ: 舞台の左右に広がる書斎（CSS で出し分け。縦長の画面では出さず、読み込まない）。 */}
      <div className={styles.backdropWide} aria-hidden="true">
        <Image src={ROOM_WIDE_SRC} alt="" fill sizes={ROOM_WIDE_SIZES} />
      </div>
      <div className={styles.backdrop} aria-hidden="true">
        <Image src={ROOM_SRC} alt="" fill priority sizes={ROOM_SIZES} />
      </div>
      <div className={`${styles.backdropShade} ${opened ? styles.backdropShadeOpen : ""}`} aria-hidden="true" />
      <div className={`${styles.rays} ${opened ? styles.raysOn : ""}`} aria-hidden="true" />
      {opened && !reducedMotion && <ConfettiLayer fanfare={fanfareMotion} />}
      <div className={`${styles.flash} ${opened && !reducedMotion ? styles.flashOn : ""}`} aria-hidden="true" />

      {/* 特典が並び終わったら、背景と宝箱を暗く沈めて、値札・一覧・購入ボタンだけを残す。 */}
      {spillStyle && (
        <>
          <div className={`${styles.spillShadeTop} ${offerPhase ? styles.spillScrimOn : ""}`} aria-hidden="true" />
          <div className={`${styles.spillScrim} ${offerPhase && !spilling ? styles.spillScrimOn : ""}`} aria-hidden="true" />
        </>
      )}
      <div className={`${styles.heading} ${opened ? styles.headingOut : ""}`}>
        <p className={styles.title}>{roulette ? "SPECIAL ROULETTE" : "PRESENT"}</p>
        <p className={styles.lead}>
          {offer.lead[0]}<br />{offer.lead[1]}
        </p>
      </div>

      <div className={`${styles.stage} ${roulette ? styles.stageWheel : ""} ${roulette && rouletteLarge ? styles.stageWheelLarge : ""} ${roulette && rouletteLarge && rouletteStopButton ? styles.stageWheelFit : ""} ${roulette && (opened || pricing) ? styles.stageWheelDone : ""} ${offerPhase && !spilling ? (spillStyle ? styles.chestGone : styles.chestDim) : ""}`}>
        <div className={`${styles.glow} ${opened ? styles.glowOn : ""}`} aria-hidden="true" />
        {roulette ? (
          <button
            type="button"
            className={`${styles.chestButton} ${styles.wheelButton}`}
            onClick={freeSpin ? stopFreeSpin : openChest}
            disabled={!freeSpin && phase !== "idle" && phase !== "intro"}
            aria-label={freeSpin ? "ルーレットを止める" : "ルーレットを回す"}
          >
            <div className={`${styles.wheelFrame} ${phase === "intro" ? styles.dropIn : phase === "idle" ? styles.wheelIdle : opened ? styles.wheelFrameWon : ""}`}>
              <div
                ref={wheelRef}
                className={styles.wheel}
                style={{
                  transform: `rotate(${spinAngle}deg)`,
                  transitionDuration: phase === "charging" ? `${rouletteSpinMs}ms` : "0ms",
                  ...(rouletteSpinEasing ? { transitionTimingFunction: rouletteSpinEasing } : {}),
                }}
              >
                <Image src={rouletteWheelSrc} alt="" fill priority sizes={CHEST_SIZES} className={styles.chestImage} />
                {/* 当たった区画を照らす光。盤と一緒に回るので、止まる角度を少しずらしても区画にぴったり重なる。 */}
                <div
                  className={`${styles.wheelWinRing} ${opened ? styles.wheelWinRingOn : ""}`}
                  style={{ transform: `rotate(${rouletteLandOn * 45}deg)` }}
                  aria-hidden="true"
                />
              </div>
              {opened && fanfareMotion && <div className={styles.wheelWinBurst} aria-hidden="true" />}
              <div ref={pointerRef} className={`${styles.wheelPointer} ${opened ? styles.wheelPointerWon : ""}`} aria-hidden="true">
                <Image src={ROULETTE_POINTER_SRC} alt="" fill priority sizes="60px" className={styles.chestImage} />
              </div>
              {opened && fanfareMotion && (
                <>
                  <div className={styles.wheelRimLight} aria-hidden="true" />
                  <div className={styles.wheelSpotlight} aria-hidden="true" />
                  <div className={styles.wheelJackpotStars} aria-hidden="true">
                    {JACKPOT_STAR_WAVES.flatMap(({ delay, duration, stars }) =>
                      stars.map(([x, y, size]) => (
                        <span
                          key={`${delay}-${x}`}
                          className={styles.wheelJackpotStar}
                          style={{
                            "--dx": `${x}cqw`,
                            "--dy": `${y}cqw`,
                            "--size": `${size}cqw`,
                            "--rot": `${x * 2}deg`,
                            "--delay": delay,
                            "--duration": duration,
                          } as CSSProperties}
                        >
                          <FeltStar />
                        </span>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>
          </button>
        ) : (
          <button
            type="button"
            className={styles.chestButton}
            onClick={openChest}
            disabled={phase !== "idle" && phase !== "intro"}
            aria-label="宝箱を開ける"
          >
            <div className={`${styles.chest} ${chestMotion}`}>
              <div className={`${styles.beam} ${opened ? styles.beamOn : ""}`} aria-hidden="true" />
              <Image
                src={CHEST_CLOSED_SRC}
                alt=""
                fill
                priority
                sizes={CHEST_SIZES}
                className={`${styles.chestImage} ${opened ? styles.hidden : ""}`}
              />
              <Image
                src={CHEST_OPEN_SRC}
                alt=""
                fill
                priority
                sizes={CHEST_SIZES}
                className={`${styles.chestImage} ${opened ? "" : styles.hidden}`}
              />
              <div
                className={`${styles.seam} ${phase === "charging" ? (startAt === "opening" ? styles.seamChargingLong : styles.seamCharging) : opened ? styles.seamHidden : ""}`}
                aria-hidden="true"
              />
            </div>
          </button>
        )}
      </div>
      {/* 完全版では値下げが止まったときに跳ね直さず、そのまま揺れ続ける。 */}
      <div key={landed && !fanfareMotion ? "alice-landed" : "alice"} className={`${styles.alice} ${startAt === "opening" && !opened ? styles.alicePresent : ""} ${opened ? styles.aliceHop : ""} ${spillStyle && offerPhase && !spilling ? styles.aliceAway : ""}`} aria-hidden="true">
        <Image src={ALICE_SRC} alt="" fill priority sizes={ALICE_SIZES} />
      </div>
      {phase === "open" && (
        <div className={`${styles.couponRise} ${roulette ? styles.couponRiseLate : ""}`}>
          <div className={reducedMotion ? "" : styles.couponFloat}>
            <CouponTicket couponJpy={couponJpy} variant="reveal" src={offer.couponSrc} label={offer.couponLabel(couponJpy)} />
          </div>
        </div>
      )}
      {phase === "pricing" && !stuck && !reducedMotion && (
        <div className={`${styles.couponRise} ${styles.couponToTag}`} aria-hidden="true">
          <CouponTicket couponJpy={couponJpy} variant="reveal" src={offer.couponSrc} label={offer.couponLabel(couponJpy)} />
        </div>
      )}
      {/* spill では、値下げが終わったら値札の絵は上へ移りながら消え、暗い背景に金の数字だけの値段に替わる。 */}
      {headStyle && offerPhase && (
        <div className={`${styles.priceHead} ${arrowHead ? styles.priceHeadArrowLayout : ""} ${startAt === "offer" || reducedMotion ? styles.priceHeadInstant : ""}`} aria-hidden="true">
          {/* 完全版の特典が10個のときは「クーポン適用で10個の特典が」の1行の下に大きな ¥699 を置き、
              下は細い金の線1本にする。上の1行と ¥699 の幅をそろえる（2026-12-09 本人の判断）。 */}
          {arrowHead ? (
            <>
              <p className={`${styles.priceHeadTop} ${styles.priceHeadIntro}`}>
                <span>
                  <em>クーポン適用</em>で{countLabel(benefitCount)}の特典が
                </span>
              </p>
              <p className={`${styles.priceHeadMain} ${styles.priceHeadMainArrow}`}>
                <span ref={headPriceRef} className={styles.priceHeadNow}>
                  <EmbroideredPrice value={priceJpy} />
                </span>
              </p>
              <span className={`${styles.priceHeadRule} ${styles.priceHeadRuleThin}`}>
                <i />
                <i />
              </span>
            </>
          ) : (
            <>
              <p className={styles.priceHeadTop}>
                <span className={styles.priceHeadCoupon}>クーポンで ¥{couponJpy.toLocaleString("ja-JP")} OFF</span>
                <s className={styles.priceHeadOld}>¥{listPriceJpy.toLocaleString("ja-JP")}</s>
              </p>
              <p className={styles.priceHeadMain}>
                <span className={styles.priceHeadLead}>{countLabel(benefitCount)}全部で</span>
                <span ref={headPriceRef} className={styles.priceHeadNow}>
                  <EmbroideredPrice value={priceJpy} />
                </span>
              </p>
              <span className={styles.priceHeadRule}>
                <i />
                <FeltStar />
                <i />
              </span>
            </>
          )}
          {ambient && (
            <span className={styles.priceTwinkles}>
              <span className={styles.priceGlow} />
              {PRICE_TWINKLES.map((twinkle, i) => (
                <span key={i} className={styles.priceTwinkle} style={twinkle as CSSProperties}>
                  <FeltStar />
                </span>
              ))}
            </span>
          )}
        </div>
      )}
      <div className={headStyle ? `${styles.tagWrap} ${offerPhase ? styles.tagWrapGone : ""}` : styles.tagWrapNone}>
      {pricing && (
        <div
          className={`${styles.priceTag} ${offer.priceLayout === "row" ? styles.priceTagRow : ""} ${stuck && !reducedMotion ? styles.tagShake : ""} ${offerPhase && !headStyle ? styles.priceTagOffer : ""}`}
          role="img"
          aria-label={`通常価格 ${listPriceJpy.toLocaleString("ja-JP")}円が、クーポンで ${priceJpy.toLocaleString("ja-JP")}円`}
        >
          <Image src={PRICE_TAG_SRC} alt="" fill priority sizes={PRICE_TAG_SIZES} />
          <div className={`${styles.oldPrice} ${counting ? styles.oldPriceSmall : ""}`}>
            <EmbroideredPrice value={listPriceJpy} />
            <div className={`${styles.strike} ${struck ? styles.strikeOn : ""}`} aria-hidden="true">
              <StrikeThread />
            </div>
          </div>
          {counting && (
            <div
              key={landed ? "landed" : "counting"}
              ref={tagPriceRef}
              className={`${styles.newPrice} ${landed && !reducedMotion ? styles.newPriceLanded : ""}`}
              // spill では、この数字が値札を離れて上へ移る（上の金の数字に引き継ぐ）ので、値札の側は消す。
              style={headStyle && offerPhase ? { visibility: "hidden" } : undefined}
            >
              {landed ? (
                <EmbroideredPrice value={priceJpy} />
              ) : (
                <CountingPrice from={listPriceJpy} to={priceJpy} onDone={priceLanded} />
              )}
            </div>
          )}
          {stuck && (
            <div className={styles.tagSticker} aria-hidden="true">
              <CouponTicket couponJpy={couponJpy} variant="reveal" src={offer.couponSrc} label={offer.couponLabel(couponJpy)} />
            </div>
          )}
          {stuck && !reducedMotion && (
            <span className={styles.tagBurst} aria-hidden="true">
              {SPARKLES.slice(0, 6).map((sparkle, index) => (
                <span
                  key={index}
                  className={styles.sparkle}
                  style={{
                    "--dx": `calc(${sparkle.dx} * 0.45)`,
                    "--dy": `calc(${sparkle.dy} * 0.35)`,
                    "--rot": sparkle.rot,
                    "--size": `calc(${sparkle.size} * 0.7)`,
                    "--delay": `calc(${STICKER_AT}ms + ${sparkle.delay})`,
                  } as CSSProperties}
                >
                  <FeltStar />
                </span>
              ))}
            </span>
          )}
          {landed && !reducedMotion && (
            <span className={styles.priceBurst} aria-hidden="true">
              {SPARKLES.map((sparkle, index) => (
                <span
                  key={index}
                  className={styles.sparkle}
                  style={{
                    "--dx": `calc(${sparkle.dx} * 0.8)`,
                    "--dy": `calc(${sparkle.dy} * 0.55)`,
                    "--rot": sparkle.rot,
                    "--size": sparkle.size,
                    "--delay": sparkle.delay,
                  } as CSSProperties}
                >
                  <FeltStar />
                </span>
              ))}
            </span>
          )}
        </div>
      )}
      </div>
      {opened && !reducedMotion && <OpenSparkles />}

      {/* 一覧は、値札と購入ボタンの画面になる前から見えない状態で置いておく（preload）。
          切り替わる瞬間に特典の配置の計算が重なって、値段が上へ移る動きが引っかかるのを避ける。 */}
      {spillStyle && (
        <BenefitShelf
          benefits={offer.benefits}
          refinedShelf={refinedShelf}
          revealed={spilled}
          instant={reducedMotion || startAt === "offer"}
          hidden={detail !== null}
          preload={!offerPhase}
          ambient={ambient}
          onPick={setDetail}
        />
      )}
      {phase === "open" ? (
        <>
          <div className={styles.revealTop} role="status" aria-live="polite">
            {roulette ? (
              <p className={`${styles.revealHeadline} ${styles.revealHeadlineJackpot}`}>
                大当たり！
                <span className={styles.revealHeadlineSub}>¥{couponJpy.toLocaleString("ja-JP")} OFF クーポン</span>
              </p>
            ) : (
              <p className={styles.revealHeadline}>クーポンをゲット！</p>
            )}
          </div>
          {!autoReceive && (
            <div className={`${styles.revealBottom} ${roulette && rouletteNote ? styles.aboveRouletteNote : ""}`}>
              <button ref={receiveRef} type="button" className={styles.receive} onClick={receive}>
                受け取る
              </button>
            </div>
          )}
        </>
      ) : phase === "pricing" ? (
        <div className={styles.revealTop} role="status" aria-live="polite">
          <p key="pricing" className={styles.revealHeadline}>クーポンを使うと...</p>
        </div>
      ) : phase === "offer" || phase === "closing" ? (
        <>
          <p className={styles.srOnly} role="status" aria-live="polite">
            {offer.offerSummary(priceJpy, offer.benefits.length)}
          </p>
          {spillStyle ? (
            detail !== null && (
              <>
                <BenefitDeck key={detail} reducedMotion={reducedMotion} benefits={offer.benefits} autoRotate={false} initialIndex={detail} />
                <button type="button" className={styles.detailClose} aria-label="一覧にもどる" onClick={() => setDetail(null)}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </>
            )
          ) : offer.benefitStyle === "stack" ? (
            <BenefitStack
              benefits={offer.benefits}
              priceJpy={priceJpy}
              reducedMotion={reducedMotion}
              skipIntro={startAt === "offer"}
              autoRotate={offer.autoRotate ?? true}
            />
          ) : (
            <BenefitDeck reducedMotion={reducedMotion} benefits={offer.benefits} autoRotate={offer.autoRotate ?? true} />
          )}
          <div className={styles.offerBottom}>
            <div className={`${styles.offerCta} ${ctaShine ? styles.offerCtaShine : ""}`}>
              {/* 光の筋は、帯を横へ動かして出す（描き直しのいらない動かし方）。並び終わりの1回と、そのあと繰り返すもの。 */}
              {ctaShine && <span className={styles.offerCtaSweep} aria-hidden="true"><i /></span>}
              {purchaseCta}
              {ambient && <span className={styles.offerCtaLight} aria-hidden="true"><i /></span>}
            </div>
            {backLabel ? (
              <div className={styles.offerNotes}>
                <p className={styles.offerGuarantee}>{guaranteeNote}</p>
                {trustNote && (
                  <p className={styles.offerTrust}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z" />
                      <path d="M9 12l2 2 4-4" />
                    </svg>
                    {trustNote}
                  </p>
                )}
              </div>
            ) : (
              <>
                <div className={styles.offerLinks}>
                  <button ref={laterRef} type="button" className={styles.offerLater} onClick={closeLater}>
                    あとで決める
                  </button>
                  <span aria-hidden="true">・</span>
                  <span>買い切り・30日間の返金保証つき</span>
                </div>
                {trustNote && (
                  <p className={styles.offerTrust}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z" />
                      <path d="M9 12l2 2 4-4" />
                    </svg>
                    {trustNote}
                  </p>
                )}
              </>
            )}
          </div>
        </>
      ) : startAt === "opening" ? null : freeSpin ? (
        <button
          type="button"
          className={`${styles.rouletteStop} ${rouletteNote ? styles.aboveRouletteNote : ""}`}
          onClick={stopFreeSpin}
        >
          ストップ！
        </button>
      ) : (
        <p className={`${styles.hint} ${roulette && rouletteNote ? styles.aboveRouletteNote : ""}`} aria-hidden="true">
          {roulette ? (phase === "charging" ? "回っています..." : "ルーレットをタップして回してね") : "宝箱をタップして開けてね"}
        </p>
      )}
      {roulette && rouletteNote && (phase === "intro" || phase === "idle" || phase === "charging" || phase === "open") && (
        <p className={`${styles.rouletteNote} ${rouletteLarge ? styles.rouletteNoteSmall : ""}`}>{rouletteNote}</p>
      )}
      </div>
    </div>,
    document.body,
  );
}

/** フェルトのクーポン券。演出の中（reveal）と、受け取ったあとのチャットの中（chat）で使う。 */
export function CouponTicket({
  couponJpy,
  variant,
  src = couponSrcFor(couponJpy),
  label = RESULT_UPGRADE_TREASURE_OFFER.couponLabel(couponJpy),
}: {
  couponJpy: number;
  variant: "reveal" | "chat";
  src?: string;
  label?: string;
}) {
  return (
    <div className={variant === "reveal" ? styles.ticketShadow : styles.ticketInChat}>
      <div
        className={styles.ticket}
        role="img"
        aria-label={`${label}${variant === "chat" ? "（受け取り済み）" : ""}`}
      >
        <Image src={src} alt="" fill sizes={COUPON_SIZES} priority={variant === "reveal"} />
        {variant === "chat" && (
          <span className={styles.ticketStamp} aria-hidden="true">受け取り<br />済み</span>
        )}
      </div>
    </div>
  );
}

/** 特典カードの中身（ラベル・絵・タイトル・説明）。 */
function BenefitFace({ benefit, compact = false }: { benefit: TreasureBenefit; compact?: boolean }) {
  return (
    <>
      <span className={styles.benefitLabel}>{benefit.label}</span>
      <span className={styles.benefitVisual} aria-hidden="true">
        {benefit.beforeAfter ? (
          <span className={styles.beforeAfter}>
            <span className={styles.beforeImage}>
              <Image src={BENEFIT_BEFORE_SRC} alt="" fill sizes="110px" />
            </span>
            <svg className={styles.arrow} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 12h14M13 6l6 6-6 6" />
            </svg>
            <span className={styles.afterImage}>
              <Image src={benefit.image} alt="" fill sizes="160px" />
            </span>
            <span className={styles.sampleBadge}>見本</span>
          </span>
        ) : benefit.screenshot ? (
          <>
            <span className={styles.benefitShot}>
              <Image src={benefit.image} alt="" fill sizes="(max-width: 520px) 52vw, 200px" />
            </span>
            {!compact && <span className={styles.sampleBadge}>見本</span>}
          </>
        ) : (
          <Image src={benefit.image} alt="" fill sizes={BENEFIT_SIZES} />
        )}
      </span>
      <span className={styles.benefitTitle}>{benefit.title}</span>
      {!compact && <span className={styles.benefitBody}>{benefit.body}</span>}
    </>
  );
}

// 先頭の特典（その人が開けようとしたもの）を1枚だけ見せておく時間。このあと残りのカードが加わる。
const STACK_HERO_HOLD_MS = 1300;
// 残りのカードは1枚ずつ、加わったと分かる間隔で入る。カードが着くたびに「＋1」「＋2」…と数える。
const STACK_GAP_MS = 200;
const STACK_LAND_MS = 340;
// 最後の1枚が着いて「＋6」になってから、合計を出すまでの間。
const STACK_SETTLE_MS = 750;
const STACK_TOTAL_HOLD_MS = 1400;
// 残りのカードが、先頭のカードの後ろへ左右に扇のように広がって加わる位置（毎回同じ見た目にするため固定値）。
// 左右交互に、外側から内側へ入る。1枚ずつ見えるよう、広めに開く。
const STACK_FAN_POSES = [
  { rot: -18, dx: -78, dy: 16, fromX: -170, fromRot: -44 },
  { rot: 18, dx: 78, dy: 16, fromX: 170, fromRot: 44 },
  { rot: -12, dx: -54, dy: 0, fromX: -150, fromRot: -36 },
  { rot: 12, dx: 54, dy: 0, fromX: 150, fromRot: 36 },
  { rot: -6, dx: -28, dy: -10, fromX: -120, fromRot: -28 },
  { rot: 6, dx: 28, dy: -10, fromX: 120, fromRot: 28 },
] as const;

function buzz(pattern: number | number[]) {
  try { navigator.vibrate?.(pattern); } catch { /* optional */ }
}

/**
 * はじめに先頭の特典（その人が開けようとしたもの）のカードが1枚だけ出る。
 * そこへ残りのカードが1枚ずつ後ろから扇のように加わり（加わるたびに「＋1」…「＋6」と数える）、
 * 「◯つ全部で ¥499」を押したあと、回る特典スライドに変わる。
 */
function BenefitStack({
  benefits,
  priceJpy,
  reducedMotion,
  skipIntro,
  autoRotate,
}: {
  benefits: readonly TreasureBenefit[];
  priceJpy: number;
  reducedMotion: boolean;
  skipIntro: boolean;
  autoRotate: boolean;
}) {
  const instant = reducedMotion || skipIntro;
  const count = benefits.length;
  const [step, setStep] = useState<"hero" | "joining" | "total" | "deck">(instant ? "deck" : "hero");
  // 先頭のカードに加わった枚数（「＋1」〜「＋6」の表示用）。
  const [added, setAdded] = useState(0);

  useEffect(() => {
    if (instant) return;
    const timers: number[] = [];
    timers.push(window.setTimeout(() => buzz(14), 380));
    timers.push(window.setTimeout(() => setStep("joining"), STACK_HERO_HOLD_MS));
    for (let i = 0; i < count - 1; i++) {
      timers.push(window.setTimeout(() => { setAdded(i + 1); buzz(8); }, STACK_HERO_HOLD_MS + i * STACK_GAP_MS + STACK_LAND_MS));
    }
    const allAdded = STACK_HERO_HOLD_MS + (count - 2) * STACK_GAP_MS + STACK_LAND_MS + STACK_SETTLE_MS;
    timers.push(window.setTimeout(() => { setStep("total"); buzz([18, 40, 28]); }, allAdded));
    timers.push(window.setTimeout(() => setStep("deck"), allAdded + STACK_TOTAL_HOLD_MS));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [count, instant]);

  if (step === "deck") {
    return <BenefitDeck reducedMotion={reducedMotion} benefits={benefits} autoRotate={autoRotate} />;
  }
  return (
    <div className={styles.stackArea}>
      <div className={`${styles.stackPile} ${step === "total" ? styles.stackPileDone : ""}`} aria-hidden="true">
        {step !== "hero" && benefits.slice(1).map((benefit, i) => {
          const pose = STACK_FAN_POSES[i % STACK_FAN_POSES.length];
          return (
            <div
              key={benefit.label}
              className={styles.stackCard}
              style={{
                "--rot": `${pose.rot}deg`,
                "--dx": `${pose.dx}px`,
                "--dy": `${pose.dy}px`,
                "--from-x": `${pose.fromX}px`,
                "--from-rot": `${pose.fromRot}deg`,
                "--delay": `${i * STACK_GAP_MS}ms`,
                zIndex: i,
              } as CSSProperties}
            >
              <span className={`${styles.benefitCard} ${styles.stackFace}`}>
                <BenefitFace benefit={benefit} compact />
              </span>
            </div>
          );
        })}
        <div className={`${styles.stackHero} ${step === "hero" ? styles.stackHeroSolo : ""}`}>
          <span className={`${styles.benefitCard} ${styles.stackFace}`}>
            <BenefitFace benefit={benefits[0]} compact />
          </span>
        </div>
        {/* カードが1枚加わるたびに「＋1」「＋2」…と数える札。数字は刺しゅうの絵。 */}
        {step === "joining" && added > 0 && (
          <div key={added} className={styles.stackPlus}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round">
              <path d="M12 4v16M4 12h16" />
            </svg>
            {/* eslint-disable-next-line @next/next/no-img-element -- 刺しゅうの数字を1文字ずつ差し替えるため、最適化を通さない素の画像にする */}
            <img src={glyphSrc(String(added))} alt="" />
          </div>
        )}
      </div>
      {step === "total" && (
        <div className={styles.totalStamp} role="img" aria-label={`${countLabel(count)}全部で ${priceJpy.toLocaleString("ja-JP")}円`}>
          <span className={styles.totalCount}>{countLabel(count)}全部で</span>
          <span className={styles.totalPrice}>
            <EmbroideredPrice value={priceJpy} />
          </span>
        </div>
      )}
    </div>
  );
}

// 特典の数の言い方。9つまでは「◯つ」、10からは「10個」（「10つ」とは言わないため。2026-12-08）。
function countLabel(count: number): string {
  return count >= 10 ? `${count}個` : `${count}つ`;
}

// 一覧の各マスへ、宝箱（一覧の下・中央）から飛んでくるときの出発点。上段から順に並ぶ（2026-12-04）。
const SHELF_FROM = [
  { fx: "0%", fy: "35vh", fr: "-8deg" },
  { fx: "106%", fy: "20vh", fr: "-22deg" },
  { fx: "0%", fy: "20vh", fr: "14deg" },
  { fx: "-106%", fy: "20vh", fr: "22deg" },
  { fx: "160%", fy: "6vh", fr: "-18deg" },
  { fx: "52%", fy: "6vh", fr: "-12deg" },
  { fx: "-52%", fy: "6vh", fr: "12deg" },
  { fx: "-160%", fy: "6vh", fr: "18deg" },
] as const;

// 完全版の特典が9つのとき（2026-12-04〜）: 先頭の横長1枚の下に4枚ずつ2段並ぶので、段ごとに4か所から飛ばす。
const SHELF_FROM_NINE = [
  SHELF_FROM[0],
  { fx: "160%", fy: "20vh", fr: "-22deg" },
  { fx: "52%", fy: "20vh", fr: "-12deg" },
  { fx: "-52%", fy: "20vh", fr: "12deg" },
  { fx: "-160%", fy: "20vh", fr: "22deg" },
  ...SHELF_FROM.slice(4),
] as const;

// 完全版の特典が10個のとき（2026-12-08〜）: 先頭の横長1枚の下に3枚ずつ3段並ぶので、段ごとに3か所から飛ばす。
const SHELF_FROM_TEN = [
  SHELF_FROM[0],
  { fx: "106%", fy: "34vh", fr: "-22deg" },
  { fx: "0%", fy: "34vh", fr: "14deg" },
  { fx: "-106%", fy: "34vh", fr: "22deg" },
  { fx: "106%", fy: "20vh", fr: "-18deg" },
  { fx: "0%", fy: "20vh", fr: "-10deg" },
  { fx: "-106%", fy: "20vh", fr: "18deg" },
  { fx: "106%", fy: "6vh", fr: "-14deg" },
  { fx: "0%", fy: "6vh", fr: "10deg" },
  { fx: "-106%", fy: "6vh", fr: "14deg" },
] as const;

// 金の値段のまわりでまたたく星の位置（値段の見出しの枠に対する割合）と大きさ・ずらす時間。
const PRICE_TWINKLES = [
  { "--x": "8%", "--y": "34%", "--size": "13px", "--delay": "0s" },
  { "--x": "93%", "--y": "22%", "--size": "16px", "--delay": "0.9s" },
  { "--x": "30%", "--y": "92%", "--size": "10px", "--delay": "1.7s" },
  { "--x": "99%", "--y": "78%", "--size": "12px", "--delay": "2.3s" },
  { "--x": "60%", "--y": "4%", "--size": "10px", "--delay": "1.3s" },
  { "--x": "87%", "--y": "97%", "--size": "11px", "--delay": "0.4s" },
  { "--x": "1%", "--y": "68%", "--size": "9px", "--delay": "2s" },
  { "--x": "82%", "--y": "6%", "--size": "9px", "--delay": "2.6s" },
  { "--x": "20%", "--y": "12%", "--size": "11px", "--delay": "1.1s" },
] as const;

/** 完全版の特典が10個のとき、「カードを押すと〜」の案内を消すまでの時間。 */
const HINT_FADE_AFTER_MS = 5000;

/**
 * 宝箱から飛び出した特典が、値札の下に並ぶ一覧（benefitStyle: "spill"）。
 * 先頭（その人が開けようとしたもの）を横長の1枚で大きく、残りを2段に並べる。押すと、その特典を大きく見られる。
 */
const BenefitShelf = memo(function BenefitShelf({
  benefits,
  refinedShelf,
  revealed,
  instant,
  hidden,
  preload,
  ambient,
  onPick,
}: {
  benefits: readonly TreasureBenefit[];
  refinedShelf: boolean;
  revealed: number;
  instant: boolean;
  hidden: boolean;
  /** 値札と購入ボタンの画面になる前。見えない・押せない状態で置いておくだけ。 */
  preload: boolean;
  /** 並び終わって落ち着いたあと。続けて出す小さな動き（順に光る・ふわふわ浮く）の対象にする。 */
  ambient: boolean;
  onPick: (index: number) => void;
}) {
  // 完全版の特典が10個のときは、「カードを押すと〜」の案内を、見えてから5秒たつか、カードを1枚押したら消す（2026-12-09 本人の判断）。
  // 行の場所は残して文字だけ消すので、下の購入ボタンは動かない。結果アップグレードの5つの特典では今までどおり出したままにする。
  const fadeHint = refinedShelf && benefits.length === 10;
  const hintVisible = revealed >= benefits.length && !preload && !hidden;
  const [hintGone, setHintGone] = useState(false);
  useEffect(() => {
    if (!fadeHint || !hintVisible || hintGone) return;
    const timer = window.setTimeout(() => setHintGone(true), HINT_FADE_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [fadeHint, hintVisible, hintGone]);
  return (
    <div className={`${styles.shelf} ${refinedShelf ? styles.shelfRefined : ""} ${hidden ? styles.shelfAway : ""} ${preload ? styles.shelfPreload : ""} ${ambient ? styles.shelfAmbient : ""}`} aria-hidden={hidden || preload ? true : undefined}>
      <div className={styles.shelfGrid}>
        {benefits.map((benefit, i) => {
          const origins = benefits.length === 10 ? SHELF_FROM_TEN : benefits.length === 9 ? SHELF_FROM_NINE : SHELF_FROM;
          const from = origins[i % origins.length];
          const shown = i < revealed;
          return (
            <button
              key={benefit.label}
              type="button"
              className={`${styles.shelfTile} ${i === 0 ? styles.shelfHero : ""} ${shown ? (instant ? "" : styles.shelfIn) : styles.shelfWaiting}`}
              style={{ "--fx": from.fx, "--fy": from.fy, "--fr": from.fr, "--i": i } as CSSProperties}
              disabled={!shown || hidden}
              aria-label={`${benefit.label} ${benefit.title}`}
              onClick={() => {
                if (fadeHint) setHintGone(true);
                onPick(i);
              }}
            >
              <span className={styles.shelfArt} aria-hidden="true">
                <Image src={benefit.image} alt="" fill sizes={BENEFIT_SIZES} style={{ objectFit: "contain" }} />
              </span>
              <span className={styles.shelfNumber} aria-hidden="true">{i + 1}</span>
              {i === 0 ? (
                <span className={styles.shelfHeroText}>
                  <span className={styles.shelfHeroTitle}>{benefit.title}</span>
                  <span className={styles.shelfHeroBody}>{benefit.shortBody ?? benefit.body}</span>
                </span>
              ) : (
                <span className={styles.shelfName}>{benefit.short ?? benefit.title}</span>
              )}
            </button>
          );
        })}
      </div>
      {revealed >= benefits.length && (
        <p className={`${styles.shelfHint} ${fadeHint && hintGone ? styles.shelfHintGone : ""}`}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 11V5.5a1.5 1.5 0 013 0V10m0 0V8.5a1.5 1.5 0 013 0V11m0 0v-.5a1.5 1.5 0 013 0V15a6 6 0 01-6 6h-.6a6 6 0 01-4.6-2.2L5 15.5a1.5 1.5 0 012.3-1.9L9 15.2V11" />
          </svg>
          カードを押すと、くわしく見られます
        </p>
      )}
    </div>
  );
});

/** 宝箱が開いたときに舞う紙ふぶき。中身は変わらないので、まわりが描き直されても作り直さない。 */
const ConfettiLayer = memo(function ConfettiLayer({ fanfare }: { fanfare: boolean }) {
  const pieces = fanfare ? FANFARE_CONFETTI : CONFETTI;
  return (
    <div aria-hidden="true">
      {pieces.map((piece, index) => (
        <span
          key={index}
          className={styles.confetti}
          style={{
            "--x": piece.x,
            "--size": piece.size,
            "--duration": piece.duration,
            "--delay": piece.delay,
            "--drift": piece.drift,
            "--rot": piece.rot,
            // 3枚に1枚は画面外から、残りは舞台の上のほうから降らせる。
            ...(fanfare && { top: index % 3 === 0 ? "-8vh" : `${8 + (index * 13) % 29}vh` }),
          } as CSSProperties}
        >
          {piece.kind === "star" ? (
            <FeltStar />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- 小さな飾りを多数動かすため、最適化を通さない素の画像にする
            <img src={piece.kind === "heart" ? HEART_SRC : FLOWER_SRC} alt="" />
          )}
        </span>
      ))}
    </div>
  );
});

/** 宝箱が開いたときに飛び散るきらめき。紙ふぶきと同じく、作り直さない。 */
const OpenSparkles = memo(function OpenSparkles() {
  return (
    <>
      {SPARKLES.map((sparkle, index) => (
        <span
          key={index}
          className={styles.sparkle}
          aria-hidden="true"
          style={{
            "--dx": sparkle.dx,
            "--dy": sparkle.dy,
            "--rot": sparkle.rot,
            "--size": sparkle.size,
            "--delay": sparkle.delay,
          } as CSSProperties}
        >
          <FeltStar />
        </span>
      ))}
    </>
  );
});

/**
 * 通常価格から支払額まで、最初は速く最後はゆっくり数える数字。
 * 1コマごとの描き直しをこの数字だけにとどめる（演出全体を毎コマ描き直すと、動きが引っかかる）。
 */
function CountingPrice({ from, to, onDone }: { from: number; to: number; onDone: () => void }) {
  const [value, setValue] = useState(from);
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);
  useEffect(() => {
    let frame = 0;
    const started = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - started) / COUNT_MS);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(from - (from - to) * eased));
      if (t < 1) {
        frame = window.requestAnimationFrame(tick);
        return;
      }
      onDoneRef.current();
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [from, to]);
  return <EmbroideredPrice value={value} />;
}

// 指でスライドを動かすときの設定。
// これ以上横に動いたらスワイプとして扱う（それ未満はタップ）。
const SWIPE_START_PX = 8;
// カード幅のこの割合ぶん指を動かすと、ちょうど1枚ぶん回る。
const SWIPE_CARD_RATIO = 0.62;
// 1枚ぶんのこの割合を超えて離したら、次（前）のカードへ送る。
const SWIPE_COMMIT_RATIO = 0.18;

/** 正面からの距離（0=正面、+1=右奥、-1=左奥、小数は指で動かしている途中）から、カードの見た目を決める。 */
function deckCardStyle(distance: number): CSSProperties {
  const away = Math.abs(distance);
  const side = distance < 0 ? -1 : 1;
  const zIndex = 30 - Math.round(away * 10) + (distance > 0 ? 1 : 0);
  if (away <= 1) {
    return {
      transform: `translateX(${46 * distance}%) translateZ(${-220 * away}px) rotateY(${-40 * distance}deg) scale(${1 - 0.14 * away})`,
      filter: away < 0.001 ? "none" : `brightness(${1 - 0.38 * away}) saturate(${1 - 0.2 * away})`,
      opacity: 1,
      zIndex,
    };
  }
  // 左右の奥から、さらに裏へ回って消えていく。
  const behind = Math.min(away - 1, 1);
  return {
    transform: `translateX(${46 * side * (1 - behind)}%) translateZ(${-220 - 200 * behind}px) rotateY(${-40 * side * (1 - behind)}deg) scale(${0.86 - 0.06 * behind})`,
    filter: "brightness(0.62) saturate(0.8)",
    opacity: 1 - behind,
    zIndex,
  };
}

/** 購入で手に入る特典のスライド。カードが輪になって回り、指で左右に動かすことも、タップで次へ進むこともできる。 */
function BenefitDeck({
  reducedMotion,
  inline = false,
  benefits = BENEFITS,
  autoRotate = true,
  initialIndex = 0,
}: {
  reducedMotion: boolean;
  inline?: boolean;
  benefits?: readonly TreasureBenefit[];
  /** 最初に正面に出すカード（何番目か）。 */
  initialIndex?: number;
  /** false のときは自動では回さない（指で動かす・タップで次へ、だけ）。 */
  autoRotate?: boolean;
}) {
  const [index, setIndex] = useState(initialIndex);
  // 指で動かしている量（カード何枚ぶんか。正の値で次のカードが正面に来る）。動かしていないときは null。
  const [drag, setDrag] = useState<number | null>(null);
  const pointer = useRef<{ id: number; startX: number; width: number; swiping: boolean; moved: number } | null>(null);
  const skipClick = useRef(false);
  const count = benefits.length;
  const dragging = drag !== null;
  useEffect(() => {
    // 指で動かしている間は自動で回さない。離すと、そこからまた数え直す。
    if (!autoRotate || reducedMotion || dragging) return;
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % count), BENEFIT_ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [autoRotate, count, index, reducedMotion, dragging]);

  const wrap = (value: number) => ((value % count) + count) % count;
  const offset = drag ?? 0;

  const endSwipe = (commit: boolean) => {
    const state = pointer.current;
    pointer.current = null;
    if (!state?.swiping) return;
    if (commit) {
      // 画面の描き直しを待たず、指が最後にいた位置で決める（素早く払ったときに取りこぼさない）。
      const moved = state.moved;
      let steps = Math.round(moved);
      if (steps === 0 && Math.abs(moved) > SWIPE_COMMIT_RATIO) steps = moved > 0 ? 1 : -1;
      if (steps !== 0) setIndex((value) => wrap(value + steps));
    }
    setDrag(null);
  };

  return (
    <>
      <div
        className={`${styles.deck} ${inline ? styles.deckInline : ""}`}
        onPointerDown={(event) => {
          if (event.pointerType === "mouse" && event.button !== 0) return;
          skipClick.current = false;
          pointer.current = {
            id: event.pointerId,
            startX: event.clientX,
            width: event.currentTarget.offsetWidth || 1,
            swiping: false,
            moved: 0,
          };
        }}
        onPointerMove={(event) => {
          const state = pointer.current;
          if (!state || state.id !== event.pointerId) return;
          const dx = event.clientX - state.startX;
          if (!state.swiping) {
            if (Math.abs(dx) < SWIPE_START_PX) return;
            state.swiping = true;
            // 指を離したときにカードの「タップで次へ」が動かないようにする。
            skipClick.current = true;
            try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* optional */ }
          }
          state.moved = -dx / (state.width * SWIPE_CARD_RATIO);
          setDrag(state.moved);
        }}
        onPointerUp={() => endSwipe(true)}
        onPointerCancel={() => endSwipe(false)}
        onDragStart={(event) => event.preventDefault()}
      >
        {benefits.map((benefit, i) => {
          // 正面からの距離を -count/2 〜 count/2 に収める（輪になっているので、近い側で数える）。
          let distance = wrap(i - index) - offset;
          distance -= Math.round(distance / count) * count;
          const front = wrap(i - index) === 0;
          return (
            <button
              key={benefit.label}
              type="button"
              className={styles.benefitCard}
              onClick={() => {
                if (skipClick.current) {
                  skipClick.current = false;
                  return;
                }
                setIndex((value) => (value + 1) % count);
              }}
              aria-label={`${benefit.label} ${benefit.title}。${benefit.body}`}
              aria-hidden={front ? undefined : true}
              tabIndex={front ? 0 : -1}
              style={{
                ...deckCardStyle(distance),
                // 指で動かしている間は、指にぴったり付いてくるようにする。
                ...(dragging ? { transition: "none" } : null),
              }}
            >
              <BenefitFace benefit={benefit} />
            </button>
          );
        })}
      </div>
      <div className={`${styles.dots} ${inline ? styles.dotsInline : ""}`} aria-hidden="true">
        {benefits.map((benefit, i) => (
          <span
            key={benefit.label}
            className={`${styles.dot} ${i === wrap(index + Math.round(offset)) ? styles.dotActive : ""}`}
          />
        ))}
      </div>
    </>
  );
}

/**
 * チャットの購入カード（日本語Webの7問の会話で、クーポンを受け取ったあと）。
 * 宝箱の演出の最後と同じ値札と特典スライドを、フェルトのカードに並べる。
 */
export function ResultUpgradeOfferCard({
  couponJpy,
  listPriceJpy,
  priceJpy,
  savedLabel,
  note,
  purchaseCta,
}: {
  couponJpy: number;
  listPriceJpy: number;
  priceJpy: number;
  savedLabel: string;
  note: string;
  purchaseCta: ReactNode;
}) {
  const [reducedMotion] = useState(prefersReducedMotion);
  return (
    <section className={styles.offerCard} aria-label="結果のアップグレード">
      <p className={styles.offerCardSaved}>{savedLabel}</p>
      <div
        className={`${styles.priceTag} ${styles.priceTagInline}`}
        role="img"
        aria-label={`通常価格 ${listPriceJpy.toLocaleString("ja-JP")}円が、クーポンで ${priceJpy.toLocaleString("ja-JP")}円`}
      >
        <Image src={PRICE_TAG_SRC} alt="" fill sizes="300px" />
        <div className={`${styles.oldPrice} ${styles.oldPriceSmall}`}>
          <EmbroideredPrice value={listPriceJpy} />
          <div className={styles.strike} aria-hidden="true">
            <StrikeThread />
          </div>
        </div>
        <div className={styles.newPrice}>
          <EmbroideredPrice value={priceJpy} />
        </div>
        <div className={styles.tagSticker} aria-hidden="true">
          <CouponTicket couponJpy={couponJpy} variant="reveal" />
        </div>
      </div>
      <p className={styles.offerCardTax}>お支払い ¥{priceJpy.toLocaleString("ja-JP")}（税込・買い切り）</p>
      <p className={styles.offerCardHeading}>¥{priceJpy.toLocaleString("ja-JP")} で手に入る{BENEFITS.length}つの特典</p>
      <div className={styles.deckInlineWrap}>
        <BenefitDeck reducedMotion={reducedMotion} inline />
      </div>
      <div className={styles.offerCardCta}>{purchaseCta}</div>
      <p className={styles.offerCardNote}>{note}</p>
    </section>
  );
}

/** 刺しゅうの数字の絵を並べて、金額（例: ¥1,398）を表示する。 */
function EmbroideredPrice({ value }: { value: number }) {
  const chars = ["¥", ...value.toLocaleString("en-US")];
  return (
    <span className={styles.price} aria-hidden="true">
      {chars.map((char, index) => (
        // eslint-disable-next-line @next/next/no-img-element -- 1文字ずつ差し替えて数えるため、最適化を通さない素の画像にする
        <img
          key={`${index}-${char}`}
          src={glyphSrc(char)}
          alt=""
          className={char === "," ? styles.comma : char === "¥" ? styles.yen : undefined}
        />
      ))}
    </span>
  );
}

/** 金の糸の取り消し線。ねじれた糸に見えるよう、濃い金と明るい金を重ねる。 */
function StrikeThread() {
  return (
    <svg viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true">
      <path d="M1 13 C30 9 70 9 99 7" fill="none" stroke="#9C6416" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M1 12.4 C30 8.4 70 8.4 99 6.4" fill="none" stroke="#F2C14E" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M1 12 C30 8 70 8 99 6" fill="none" stroke="#FFF3C4" strokeWidth="0.7" strokeDasharray="2 1.6" strokeLinecap="round" />
    </svg>
  );
}

/** ふっくらしたフェルトの金の星（舞う飾り・きらめき）。 */
function FeltStar() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <radialGradient id="felt-star-fill" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0%" stopColor="#FFF0B8" />
          <stop offset="55%" stopColor="#F2C14E" />
          <stop offset="100%" stopColor="#C98E25" />
        </radialGradient>
      </defs>
      <path
        d="M12 1.8l3 6.3 6.9.8-5.1 4.7 1.4 6.8L12 16.9l-6.2 3.5 1.4-6.8-5.1-4.7 6.9-.8z"
        fill="url(#felt-star-fill)"
        stroke="#B57E1E"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
      <path
        d="M12 5.2l2 4.2 4.6.5-3.4 3.1.9 4.5L12 15.2l-4.1 2.3.9-4.5-3.4-3.1 4.6-.5z"
        fill="none"
        stroke="#FFF6D6"
        strokeWidth="0.7"
        strokeDasharray="1.2 1"
        opacity="0.8"
      />
    </svg>
  );
}
