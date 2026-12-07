"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import { trackViaApi } from "@/lib/track";

const COPY = {
  ja: {
    question: "この結果、当たってる？",
    labels: [
      "まったく当たってない",
      "あまり当たってない",
      "どちらとも言えない",
      "けっこう当たってる",
      "すごく当たってる",
    ],
    thanks: "答えてくれてありがとう！",
  },
  ko: {
    question: "이 결과, 잘 맞나요?",
    labels: ["전혀 안 맞아요", "별로 안 맞아요", "잘 모르겠어요", "꽤 맞아요", "완전 맞아요"],
    thanks: "답해 줘서 고마워요!",
  },
  en: {
    question: "Does this result sound like you?",
    labels: ["Not at all", "Not really", "Not sure", "Mostly", "Spot on"],
    thanks: "Thanks for telling us!",
  },
  id: {
    question: "Apakah hasil ini cocok denganmu?",
    labels: ["Sama sekali tidak", "Kurang cocok", "Tidak yakin", "Cukup cocok", "Sangat cocok"],
    thanks: "Terima kasih atas jawabanmu!",
  },
};

const MOUTH_PATHS = [
  "M12 26q8-12 16 0",
  "M13 25q7-6 14 0",
  "M14 24h12",
  "M13 22q7 9 14 0",
  "M12 21h16q-2 8-8 8t-8-8Z",
];

type Props = {
  userId: string | null;
  typeId: string;
  fullCode: string | null;
  locale: "ja" | "ko" | "en" | "id";
};

export default function ResultAccuracyRating({ userId, typeId, fullCode, locale }: Props) {
  const [rating, setRating] = useState<number | null>(null);
  const storageKey = `torisetsu_result_accuracy_v1:${userId ?? "preview"}`;
  const { question, labels, thanks } = COPY[locale];

  useEffect(() => {
    let savedRating: number | null = null;
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved !== null && /^[1-5]$/.test(saved)) savedRating = Number(saved);
    } catch {
      // 保存先が使えない場合も評価はできる。
    }
    // 初回の表示をそろえ、ブラウザーに保存された評価はマウント後に反映する。
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRating(savedRating);
  }, [storageKey]);

  function selectRating(nextRating: number) {
    if (nextRating === rating) return;

    setRating(nextRating);
    try {
      window.localStorage.setItem(storageKey, String(nextRating));
    } catch {
      // 保存先が使えない場合も計測は続ける。
    }
    trackViaApi("result_accuracy_rated", {
      rating: nextRating,
      previousRating: rating,
      typeId,
      fullCode,
      userId,
      placement: "me_bottom",
      ratingVersion: "v1",
    });
  }

  function handleRadioKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const { key, currentTarget } = event;
    let step: number;
    if (key === "ArrowRight" || key === "ArrowDown") {
      step = 1;
    } else if (key === "ArrowLeft" || key === "ArrowUp") {
      step = -1;
    } else {
      return;
    }

    event.preventDefault();
    const nextIndex = (index + step + labels.length) % labels.length;
    currentTarget.parentElement?.querySelectorAll("button")[nextIndex]?.focus();
    selectRating(nextIndex + 1);
  }

  return (
    <div className="mx-auto w-full max-w-[560px] text-center">
      <p className="text-[15px] font-bold text-[#5B5F7A]">{question}</p>
      <div role="radiogroup" aria-label={question} className="mt-3 flex justify-center gap-2 min-[360px]:gap-4">
        {labels.map((label, index) => {
          const value = index + 1;
          const selected = rating === value;

          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={label}
              tabIndex={value === (rating ?? 1) ? 0 : -1}
              onClick={() => selectRating(value)}
              onKeyDown={(event) => handleRadioKeyDown(event, index)}
              className={`flex size-11 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E2E5C] ${
                selected ? "bg-[#EEF0FA] text-[#2E2E5C]" : "text-[#9A9DB0] hover:text-[#2E2E5C]"
              }`}
            >
              <svg
                width="40"
                height="40"
                viewBox="0 0 40 40"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="20" cy="20" r="17" />
                <path d="M14 15v2m12-2v2" />
                <path d={MOUTH_PATHS[index]} />
              </svg>
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className="mt-2 min-h-5 text-[13px] leading-5 text-[#6E717A]">
        {rating !== null ? thanks : null}
      </p>
    </div>
  );
}
