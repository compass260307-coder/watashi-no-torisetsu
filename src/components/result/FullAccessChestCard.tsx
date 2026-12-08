"use client";

// 自己診断結果ページ・友達診断ページ（2026-12-02〜）の末尾に置く宝箱。宝箱の演出（ResultUpgradeTreasure）の最初の場面を、
// そのままページの中に小窓として置く。押すと全画面の演出が「宝箱が開くところ」から始まる。
// 同じタブでクーポンを受け取り済みの人には開いた宝箱を見せ、押すと値札と特典から再開する。
//
// 動き（2026-11-27）: 小窓が画面に入ったときに、宝箱が台座へ落ちてきてAliceが顔を出す（演出の冒頭と同じ動き）。
// そのあとは数秒おきに宝箱が震え、ふたのすき間の光が強まる（押せる・中に何かある、を伝える）。
// 受け取り済みの開いた宝箱は、落とさず・震わせずにそのまま見せる。

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { fullAccessCouponReceived, subscribeFullAccessCouponReceived } from "@/components/result/FullAccessTreasure";
import {
  ROOM_WIDE_SIZES,
  ROOM_WIDE_SRC,
  ROULETTE_POINTER_SRC,
  ROULETTE_WHEEL_800_SRC,
} from "@/components/result-upgrade/ResultUpgradeTreasure";
import { FULL_ACCESS_TREASURE_LEAD } from "@/lib/full-access-treasure-lead";
import styles from "./FullAccessChestCard.module.css";

const ROOM_SRC = "/result-upgrade/treasure-room.webp";
const CHEST_CLOSED_SRC = "/result-upgrade/treasure-closed.webp";
const CHEST_OPEN_SRC = "/result-upgrade/treasure-open.webp";
const ALICE_SRC = "/result-upgrade/alice-cheer.webp";
// スマホ・タブレット縦: カードの幅は最大460px。宝箱はその54%、Aliceは27%。
// PC幅（768px以上の横長の画面）: カードは本文と同じ横長（最大1080px・高さ480px）。舞台は中央に幅約430pxで置き、
//   左右には全画面の演出と同じ「左右に広がる書斎」の絵を敷く。カードは全画面の演出の一部を切り取った形になり、
//   押すとそのまま全画面へ広がる。
const ROOM_SIZES = "(max-width: 492px) 100vw, 460px";
const CHEST_SIZES = "(max-width: 492px) 54vw, 250px";
const ALICE_SIZES = "(max-width: 492px) 27vw, 125px";
// 特典ルーレットの盤（reveal="roulette"）。幅の50%。
const WHEEL_SIZES = "(max-width: 492px) 50vw, 230px";

export function FullAccessChestCard({
  onOpen,
  lead = FULL_ACCESS_TREASURE_LEAD.self,
  reveal = "chest",
  couponJpy = 800,
}: {
  onOpen: () => void;
  /** 見出しの2行。友達診断ページでは「友達診断してくれた」（lib/full-access-treasure-lead.ts）。 */
  lead?: readonly [string, string];
  /**
   * 小窓に置くもの。"chest" は宝箱。"roulette" は押した先の演出と同じ特典ルーレットの盤を置き、
   * 全員が大当たりになることを押す前から書いておく。
   */
  reveal?: "chest" | "roulette";
  /** reveal="roulette" の注記に出すクーポンの額（円）。盤の絵は ¥800 の盤。 */
  couponJpy?: number;
}) {
  const roulette = reveal === "roulette";
  const received = useSyncExternalStore(subscribeFullAccessCouponReceived, fullAccessCouponReceived, () => false);
  // 小窓の半分が画面に入ったら「着いた」とする。着くまでは台座だけを見せておく。一度着いたら戻さない。
  const cardRef = useRef<HTMLButtonElement>(null);
  const [arrived, setArrived] = useState(false);
  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      const timer = window.setTimeout(() => setArrived(true), 0);
      return () => window.clearTimeout(timer);
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setArrived(true);
          io.disconnect();
        }
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  // 受け取り済みの人には、待たせずに開いた宝箱を見せる。
  const waiting = !arrived && !received;
  const lively = arrived && !received;
  return (
    <button ref={cardRef} type="button" className={styles.card} onClick={onOpen}>
      {/* data-treasure-origin: 演出がこの舞台の位置・大きさから全画面へ広がる（ResultUpgradeTreasure）。 */}
      <span className={styles.scene} data-treasure-origin="" aria-hidden="true">
        {/* PC幅だけ: 左右に広がる書斎（CSS で出し分け。スマホでは出さず、読み込まない）。 */}
        <span className={styles.roomWide}>
          <Image src={ROOM_WIDE_SRC} alt="" fill sizes={ROOM_WIDE_SIZES} className={styles.room} />
        </span>
        <span className={styles.roomPortrait}>
          <Image src={ROOM_SRC} alt="" fill sizes={ROOM_SIZES} className={styles.room} />
        </span>
        <span className={styles.shade} />
        <span className={`${styles.stage} ${roulette ? styles.stageWheel : ""}`}>
          <span className={`${styles.glow} ${received ? styles.glowOn : ""}`} />
          {roulette ? (
            <span className={`${styles.wheelFrame} ${waiting ? styles.waiting : ""} ${lively ? styles.wheelDropIn : ""}`}>
              <span className={styles.wheel}>
                <Image src={ROULETTE_WHEEL_800_SRC} alt="" fill sizes={WHEEL_SIZES} className={styles.chestImage} />
              </span>
              <span className={styles.wheelPointer}>
                <Image src={ROULETTE_POINTER_SRC} alt="" fill sizes="40px" className={styles.chestImage} />
              </span>
            </span>
          ) : (
            <span className={`${styles.chest} ${waiting ? styles.waiting : ""} ${lively ? styles.dropIn : ""}`}>
              <Image src={received ? CHEST_OPEN_SRC : CHEST_CLOSED_SRC} alt="" fill sizes={CHEST_SIZES} className={styles.chestImage} />
              {lively && <span className={styles.seam} />}
            </span>
          )}
        </span>
        <span className={`${styles.alice} ${waiting ? styles.waiting : ""} ${lively ? styles.aliceIn : styles.aliceSway}`}>
          <Image src={ALICE_SRC} alt="" fill sizes={ALICE_SIZES} className={styles.chestImage} />
        </span>
      </span>
      <span className={styles.heading}>
        <span className={styles.title}>{roulette ? "SPECIAL ROULETTE" : "PRESENT"}</span>
        <span className={styles.lead}>
          {received ? (
            <>クーポンは<br />受け取り済みです</>
          ) : (
            <>{lead[0]}<br />{lead[1]}</>
          )}
        </span>
      </span>
      <span className={`${styles.hint} ${roulette && !received ? styles.hintAboveNote : ""} ${waiting ? styles.waiting : ""} ${lively ? styles.hintIn : styles.hintBob}`}>
        {received ? "タップして10個の特典を見る" : roulette ? "ルーレットをタップして回してね" : "宝箱をタップして開けてね"}
      </span>
      {/* 全員が同じ結果になることを、押す前から明かしておく（抽選に見せない）。演出の注記と同じ文。 */}
      {roulette && !received && (
        <span className={styles.rouletteNote}>
          ※この特典ルーレットは、<strong>全員が大当たり（¥{couponJpy.toLocaleString("ja-JP")} OFF）</strong>になります
        </span>
      )}
    </button>
  );
}
