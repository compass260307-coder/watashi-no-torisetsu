"use client";

// 日本語Webの結果アップグレード: 7問を答え終えたあと、宝箱の代わりに会話の中で回す「特典ルーレット」(2026-12-03、ローカルで試作)。
//
// - 盤の8つの区画はすべて「¥499 OFF」。どこに止まっても同じ ¥499 OFF クーポンが当たる。
// - 抽選に見せない: 回す前から、盤の上に「完全版を購入した方は、全員 ¥499 OFF が当たります」と書く
//   (全員に同じ額のクーポンを付けるため、運よく当たったように見せない。景品表示法の有利誤認を避ける)。
// - 回すのは本人のタップ。止まったら「当たり！」を見せてから onWon を呼び、会話はクーポン → 値札と特典へ進む
//   (宝箱で受け取ったあとと同じ流れ)。
// - 動きを減らす設定では、回る時間を短くし、光や紙ふぶきを出さない。

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import styles from "./ResultUpgradeRoulette.module.css";

export const ROULETTE_WHEEL_SRC = "/result-upgrade/roulette-wheel.webp";
export const ROULETTE_POINTER_SRC = "/result-upgrade/roulette-pointer.webp";

// 回る時間と回転数。最後はゆっくり止まる。
const SPIN_MS = 4_200;
const SPIN_MS_REDUCED = 900;
const TURNS = 6;
// 止まって「当たり！」を見せてから、クーポンへ進むまで。
const WON_HOLD_MS = 1_600;

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

export function ResultUpgradeRoulette({
  couponJpy,
  onWon,
}: {
  couponJpy: number;
  onWon: () => void;
}) {
  const [phase, setPhase] = useState<"ready" | "spinning" | "won">("ready");
  const [angle, setAngle] = useState(0);
  const [reduced] = useState(prefersReducedMotion);
  const onWonRef = useRef(onWon);
  useEffect(() => {
    onWonRef.current = onWon;
  }, [onWon]);

  useEffect(() => {
    if (phase !== "spinning") return;
    const timer = window.setTimeout(() => setPhase("won"), reduced ? SPIN_MS_REDUCED : SPIN_MS);
    return () => window.clearTimeout(timer);
  }, [phase, reduced]);

  useEffect(() => {
    if (phase !== "won") return;
    const timer = window.setTimeout(() => onWonRef.current(), WON_HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);

  function spin() {
    if (phase !== "ready") return;
    // どの区画も同じ ¥499 OFF。盤の絵は区画の真ん中が真上 (0度・45度…) にあるので、そこから少しだけずらして止める。
    const segment = Math.floor(Math.random() * 8);
    const jitter = (Math.random() - 0.5) * 20;
    setAngle(360 * (reduced ? 1 : TURNS) + segment * 45 + jitter);
    setPhase("spinning");
  }

  const yen = `¥${couponJpy.toLocaleString("ja-JP")}`;

  return (
    <section className={styles.card} aria-label="特典ルーレット">
      <p className={styles.kicker}>完全版をご購入の方へ</p>
      <h3 className={styles.title}>特典ルーレット</h3>
      <p className={styles.note}>
        完全版を購入した方は、<strong>全員 {yen} OFF</strong> が当たります
      </p>

      <div className={`${styles.stage} ${phase === "won" ? styles.stageWon : ""}`}>
        <span aria-hidden="true" className={styles.glow} />
        <div
          className={styles.wheel}
          style={{
            transform: `rotate(${angle}deg)`,
            transitionDuration: phase === "ready" ? "0ms" : `${reduced ? SPIN_MS_REDUCED : SPIN_MS}ms`,
          }}
        >
          <Image src={ROULETTE_WHEEL_SRC} alt="" fill sizes="260px" className={styles.wheelImage} priority />
        </div>
        <div className={styles.pointer} aria-hidden="true">
          <Image src={ROULETTE_POINTER_SRC} alt="" fill sizes="44px" className={styles.pointerImage} />
        </div>
        {phase === "won" && !reduced ? (
          <span aria-hidden="true" className={styles.confetti}>
            {Array.from({ length: 12 }, (_, i) => <i key={i} style={{ ["--i" as string]: i }} />)}
          </span>
        ) : null}
      </div>

      <div className={styles.footer} aria-live="polite">
        {phase === "won" ? (
          <p className={styles.won}>
            <span className={styles.wonLabel}>当たり！</span>
            <span className={styles.wonValue}>{yen} OFF クーポン</span>
          </p>
        ) : (
          <button type="button" onClick={spin} disabled={phase !== "ready"} className={styles.spinButton}>
            {phase === "ready" ? "ルーレットを回す" : "回っています..."}
          </button>
        )}
      </div>
    </section>
  );
}
