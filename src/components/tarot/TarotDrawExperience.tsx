"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import UnmeiUpgradeInvite, { type UnmeiUpgradeOffer } from "@/components/uranai/UnmeiUpgradeInvite";
import { trackViaApi } from "@/lib/track";
import { ARCANA, arcanaName, tarotThemes, type TarotRoomLocale, type TarotTheme } from "./tarot-themes";
import type { TarotTypeNote } from "@/components/tarot/tarot-type-note";
import { KO_READING_EXAMPLES, KO_READING_OPENERS } from "./tarot-reading-ko";
import styles from "./TarotDrawExperience.module.css";
import {
  tarotModes,
  type TarotLocale,
  type TarotMode,
} from "./tarot-data";

type Phase = "ready" | "shuffling" | "cutting" | "selecting" | "revealed";
type CardName = "moon" | "star" | "sun";

const ROOM_SCENES = [
  { id: "shuffle", src: "/mascot/tarot-alice-shuffle-room-v2.webp" },
  { id: "cut", src: "/mascot/tarot-alice-cut-room-v1.webp" },
  { id: "select", src: "/mascot/tarot-alice-select-room-v1.webp" },
] as const;

// Aliceの占い部屋 (没入型) の文言。日本語と韓国語は同じ演出で、文だけ切り替える。
const ROOM_COPY = {
  ja: {
    sceneAlt: {
      shuffle: "Aliceが両手でカードを混ぜるタロットの部屋",
      cut: "Aliceがカードの山を選ぶように案内するタロットの部屋",
      select: "Aliceがテーブルのカードへ優しく手を添えるタロットの部屋",
    },
    pathPrefix: "",
    themeTitle: (title: string) => `${title}について`,
    readyLines: ["気になることを思い浮かべてね。", "あなたのカードを読んでみるね。"],
    readingLines: ["Aliceが", "読み解き中..."],
    viewResult: "結果をみる",
    choosePile: "気になる山をひとつ選んでね。",
    chooseCards: (count: number) => `気になるカードを${count}枚選んでね。`,
  },
  ko: {
    sceneAlt: {
      shuffle: "Alice가 두 손으로 카드를 섞는 타로의 방",
      cut: "Alice가 카드 더미를 고르도록 안내하는 타로의 방",
      select: "Alice가 테이블의 카드에 살며시 손을 얹는 타로의 방",
    },
    pathPrefix: "/ko",
    themeTitle: (title: string) => `${title}에 대해`,
    readyLines: ["마음에 걸리는 일을 떠올려 보세요.", "당신의 카드를 읽어 볼게요."],
    readingLines: ["Alice가", "읽고 있어요..."],
    viewResult: "결과 보기",
    choosePile: "마음이 가는 더미를 하나 골라 주세요.",
    chooseCards: (count: number) => `마음이 가는 카드를 ${count}장 골라 주세요.`,
  },
} as const;
const roomLocaleOf = (locale: TarotLocale): TarotRoomLocale | null =>
  locale === "ja" || locale === "ko" ? locale : null;

const CARD_BACK = "/tarot/card-back.webp";
const CARD_ART: Record<CardName, string> = {
  moon: "/tarot/the-moon.webp",
  star: "/tarot/the-star.webp",
  sun: "/tarot/the-sun.webp",
};
const CARD_INFO: Record<CardName, { title: string; keyword: string }> = {
  moon: { title: "XVIII 月", keyword: "曖昧さの中の本音" },
  star: { title: "XVII 星", keyword: "希望を信じ直す" },
  sun: { title: "XIX 太陽", keyword: "明るい前進" },
};
const KO_CARD_INFO: typeof CARD_INFO = {
  moon: { title: "XVIII 달", keyword: "모호함 속의 진심" },
  star: { title: "XVII 별", keyword: "희망을 다시 믿기" },
  sun: { title: "XIX 태양", keyword: "밝은 전진" },
};
const EN_CARD_INFO: typeof CARD_INFO = {
  moon: { title: "XVIII The Moon", keyword: "Truth inside uncertainty" },
  star: { title: "XVII The Star", keyword: "Trusting hope again" },
  sun: { title: "XIX The Sun", keyword: "Clear forward motion" },
};
const ID_CARD_INFO: typeof CARD_INFO = {
  moon: { title: "XVIII Bulan", keyword: "Kebenaran di dalam ketidakpastian" },
  star: { title: "XVII Bintang", keyword: "Memercayai harapan kembali" },
  sun: { title: "XIX Matahari", keyword: "Langkah maju yang jelas" },
};
const HIDDEN_CARDS: CardName[] = ["moon", "sun", "star", "moon", "sun"];

const SINGLE_READINGS: Record<
  CardName,
  { summary: string; details: readonly { title: string; text: string }[] }
> = {
  moon: {
    summary: "月は、まだ言葉になっていない気持ちを急いで決めなくていいと伝えています。今日は答えよりも、自分が何に揺れているのかを丁寧に見つける日です。",
    details: [
      { title: "カードが示すこと", text: "曖昧さの奥にある小さな違和感が、本音へ戻る入口になります。" },
      { title: "今日の注意", text: "不安から結論を出したり、相手の気持ちを決めつけたりしないこと。" },
      { title: "今日の行動", text: "気になることをひとつ書き出し、事実と想像を分けてみて。" },
    ],
  },
  star: {
    summary: "星は、希望を取り戻しながら自分の感覚を信じ直すカードです。今日は、すぐに答えを出すより、心が少し明るくなる方向を選ぶことが流れを整えます。",
    details: [
      { title: "カードが示すこと", text: "焦りを手放したときに、本当に望んでいる方向が見えてきます。" },
      { title: "今日の注意", text: "周りの正解に合わせるために、自分の小さな違和感を無視しないこと。" },
      { title: "今日の行動", text: "気になっていたことを、結果を求めず10分だけ始めてみて。" },
    ],
  },
  sun: {
    summary: "太陽は、迷いの中に十分な光が差していることを伝えています。今日は遠慮して小さく収まるより、うれしいと思える方向へ素直に動くほど流れが開きます。",
    details: [
      { title: "カードが示すこと", text: "率直さと行動力が、停滞していた状況を明るく動かします。" },
      { title: "今日の注意", text: "勢いだけで約束を増やさず、できる範囲を確かめること。" },
      { title: "今日の行動", text: "先延ばしにしていた連絡を、短い一言から送ってみて。" },
    ],
  },
};

const KO_SINGLE_READINGS: typeof SINGLE_READINGS = {
  moon: {
    summary: "달은 아직 말로 표현하지 못한 마음을 서둘러 결정하지 않아도 된다고 전해요. 오늘은 답을 내리기보다 내가 무엇 때문에 흔들리는지 차분히 살펴보는 날이에요.",
    details: [
      { title: "카드가 보여 주는 것", text: "모호함 속에 숨은 작은 위화감이 진심으로 돌아가는 입구가 돼요." },
      { title: "오늘의 주의점", text: "불안한 마음으로 결론을 내리거나 상대의 마음을 단정하지 마세요." },
      { title: "오늘의 행동", text: "마음에 걸리는 일을 하나 적고 사실과 상상을 나누어 보세요." },
    ],
  },
  star: {
    summary: "별은 희망을 되찾으며 내 감각을 다시 믿는 카드예요. 오늘은 바로 답을 내기보다 마음이 조금 밝아지는 방향을 선택할수록 흐름이 정돈돼요.",
    details: [
      { title: "카드가 보여 주는 것", text: "조급함을 내려놓을 때 내가 진정으로 원하는 방향이 보여요." },
      { title: "오늘의 주의점", text: "주변의 정답에 맞추려고 내 안의 작은 위화감을 무시하지 마세요." },
      { title: "오늘의 행동", text: "마음에 두었던 일을 결과를 바라지 말고 딱 10분만 시작해 보세요." },
    ],
  },
  sun: {
    summary: "태양은 망설임 속에도 충분한 빛이 비치고 있다고 전해요. 오늘은 나를 작게 줄이기보다 기쁘다고 느끼는 방향으로 솔직하게 움직일수록 흐름이 열려요.",
    details: [
      { title: "카드가 보여 주는 것", text: "솔직함과 행동력이 멈춰 있던 상황을 밝게 움직여요." },
      { title: "오늘의 주의점", text: "기세만으로 약속을 늘리지 말고 내가 할 수 있는 범위를 확인하세요." },
      { title: "오늘의 행동", text: "미루고 있던 연락을 짧은 한마디부터 보내 보세요." },
    ],
  },
};
const EN_SINGLE_READINGS: typeof SINGLE_READINGS = {
  moon: { summary: "The Moon says you do not need to force a feeling into words before it is ready. Today, notice what is making you waver before you choose an answer.", details: [{ title: "What the card shows", text: "A small discomfort inside the uncertainty may be the doorway back to what you really feel." }, { title: "Take care", text: "Do not let anxiety decide the ending or assume you already know what someone else feels." }, { title: "Try this today", text: "Write down one concern, then separate what you know from what you imagine." }] },
  star: { summary: "The Star invites you to recover hope and trust your own sense of direction. Choose the path that makes your inner world feel a little brighter.", details: [{ title: "What the card shows", text: "When urgency softens, the direction you genuinely want becomes easier to see." }, { title: "Take care", text: "Do not dismiss a quiet discomfort just to match someone else's idea of the right answer." }, { title: "Try this today", text: "Give something you care about ten minutes, without demanding a result." }] },
  sun: { summary: "The Sun says there is already enough light to move. Honest, joyful action can open what has felt stuck.", details: [{ title: "What the card shows", text: "Candor and momentum can bring warmth and clarity back into the situation." }, { title: "Take care", text: "Do not make promises based on excitement alone; check what you can realistically sustain." }, { title: "Try this today", text: "Send the short message you have been postponing." }] },
};
const ID_SINGLE_READINGS: typeof SINGLE_READINGS = {
  moon: { summary: "Bulan berkata kamu tidak perlu memaksa perasaan menjadi kata-kata sebelum siap. Perhatikan apa yang membuatmu bimbang sebelum memilih jawaban.", details: [{ title: "Yang ditunjukkan kartu", text: "Rasa tidak nyaman kecil di dalam ketidakpastian dapat menjadi pintu menuju perasaanmu yang sebenarnya." }, { title: "Perhatikan", text: "Jangan biarkan kecemasan menentukan akhir atau menganggap kamu sudah tahu perasaan orang lain." }, { title: "Coba hari ini", text: "Tuliskan satu kekhawatiran, lalu pisahkan hal yang kamu ketahui dari yang kamu bayangkan." }] },
  star: { summary: "Bintang mengajakmu memulihkan harapan dan memercayai arahmu sendiri. Pilih jalan yang membuat batinmu terasa sedikit lebih terang.", details: [{ title: "Yang ditunjukkan kartu", text: "Ketika rasa terburu-buru mereda, arah yang sungguh kamu inginkan menjadi lebih mudah terlihat." }, { title: "Perhatikan", text: "Jangan abaikan rasa tidak nyaman hanya untuk mengikuti jawaban benar versi orang lain." }, { title: "Coba hari ini", text: "Berikan sepuluh menit untuk hal yang kamu pedulikan tanpa menuntut hasil." }] },
  sun: { summary: "Matahari berkata sudah ada cukup cahaya untuk bergerak. Tindakan yang jujur dan penuh sukacita dapat membuka hal yang terasa buntu.", details: [{ title: "Yang ditunjukkan kartu", text: "Kejujuran dan momentum dapat membawa kehangatan serta kejernihan kembali." }, { title: "Perhatikan", text: "Jangan membuat janji hanya karena bersemangat; periksa apa yang realistis untuk kamu pertahankan." }, { title: "Coba hari ini", text: "Kirim pesan singkat yang selama ini kamu tunda." }] },
};

type ThreeReading = {
  summary: string;
  details: readonly { title: string; text: string }[];
};

const THREE_READING: ThreeReading = {
  summary: "月から星、そして太陽へ。迷いの中で感覚を研ぎ澄ませてきた時間が、希望を経て、はっきりした前進へ向かう並びです。",
  details: [
    { title: "3枚のつながり", text: "不安を消そうとするより、曖昧さの中で見つけた本音を信じることが転換点になります。" },
    { title: "これから起こる変化", text: "自分で納得して選んだ方向ほど、周囲との関係や状況が明るく開けていきます。" },
    { title: "今できること", text: "結論を急がず、いちばん避けていた選択肢を一度だけ言葉にしてみて。" },
  ],
};

const KO_THREE_READING: ThreeReading = {
  summary: "달에서 별을 지나 태양으로. 망설임 속에서 감각을 가다듬어 온 시간이 희망을 거쳐 분명한 전진으로 이어지는 카드 배열이에요.",
  details: [
    { title: "세 장의 연결", text: "불안을 없애려 하기보다 모호함 속에서 찾은 진심을 믿는 것이 전환점이 돼요." },
    { title: "앞으로 생길 변화", text: "내가 납득하고 고른 방향일수록 주변 관계와 상황이 밝게 열려요." },
    { title: "지금 할 수 있는 것", text: "결론을 서두르지 말고 가장 피하고 있던 선택지를 한 번만 말로 꺼내 보세요." },
  ],
};
const EN_THREE_READING: ThreeReading = {
  summary: "From the Moon to the Star and then the Sun, these cards trace a path from uncertainty through renewed hope to clear action.",
  details: [{ title: "How the cards connect", text: "The turning point is not erasing uncertainty, but trusting the truth you found inside it." }, { title: "What may change", text: "The direction you choose with genuine conviction can bring more openness to both circumstances and relationships." }, { title: "What you can do now", text: "Without forcing a conclusion, name the option you have been most reluctant to consider." }],
};
const ID_THREE_READING: ThreeReading = {
  summary: "Dari Bulan menuju Bintang lalu Matahari, kartu-kartu ini menggambarkan perjalanan dari ketidakpastian, melewati harapan baru, hingga tindakan yang jelas.",
  details: [{ title: "Hubungan ketiga kartu", text: "Titik baliknya bukan menghapus ketidakpastian, melainkan memercayai kebenaran yang kamu temukan di dalamnya." }, { title: "Hal yang mungkin berubah", text: "Arah yang kamu pilih dengan keyakinan sejati dapat membuka keadaan dan hubungan." }, { title: "Yang bisa dilakukan sekarang", text: "Tanpa memaksakan kesimpulan, sebutkan pilihan yang paling enggan kamu pertimbangkan." }],
};

const YES_NO_READINGS: Record<CardName, { answer: string; condition: string; summary: string }> = {
  moon: {
    answer: "WAIT",
    condition: "今は答えを急がない",
    summary: "月は、まだ見えていない条件があることを示しています。今はYESかNOを決めるより、不安の正体を確認してから選び直すのがよさそうです。",
  },
  star: {
    answer: "YES",
    condition: "小さく試しながら進む",
    summary: "星は、望んでいる方向へ進むことを静かに後押ししています。大きく賭けるのではなく、小さな一歩から確かめるなら答えはYESです。",
  },
  sun: {
    answer: "YES",
    condition: "条件を整えて進む",
    summary: "太陽は、前へ進む力と状況が明らかになる流れを示します。答えはYES。ただし、曖昧なまま進めず条件を言葉にすることが必要です。",
  },
};

const KO_YES_NO_READINGS: typeof YES_NO_READINGS = {
  moon: {
    answer: "WAIT",
    condition: "지금은 답을 서두르지 않기",
    summary: "달은 아직 보이지 않는 조건이 있다고 알려 줘요. 지금은 YES나 NO를 정하기보다 불안의 정체를 확인한 뒤 다시 선택하는 편이 좋아요.",
  },
  star: {
    answer: "YES",
    condition: "작게 시험하며 나아가기",
    summary: "별은 내가 원하는 방향으로 나아가도록 조용히 등을 밀어 줘요. 크게 걸기보다 작은 한 걸음부터 확인한다면 답은 YES예요.",
  },
  sun: {
    answer: "YES",
    condition: "조건을 정리하고 나아가기",
    summary: "태양은 앞으로 나아갈 힘과 상황이 분명해지는 흐름을 보여 줘요. 답은 YES. 다만 모호한 채로 움직이지 말고 조건을 말로 정리해야 해요.",
  },
};
const EN_YES_NO_READINGS: typeof YES_NO_READINGS = {
  moon: { answer: "WAIT", condition: "Do not rush the answer", summary: "The Moon suggests that an important condition is still hidden. Understand what is driving the uncertainty before choosing YES or NO." },
  star: { answer: "YES", condition: "Move forward with a small experiment", summary: "The Star quietly supports the direction you hope to take. The answer is YES if you begin with a small, testable step." },
  sun: { answer: "YES", condition: "Clarify the terms first", summary: "The Sun points toward movement and clarity. The answer is YES, provided you name the conditions instead of moving through ambiguity." },
};
const ID_YES_NO_READINGS: typeof YES_NO_READINGS = {
  moon: { answer: "TUNGGU", condition: "Jangan terburu-buru menjawab", summary: "Bulan menunjukkan masih ada syarat penting yang tersembunyi. Pahami sumber keraguan sebelum memilih YA atau TIDAK." },
  star: { answer: "YA", condition: "Maju dengan percobaan kecil", summary: "Bintang mendukung arah yang ingin kamu tuju. Jawabannya YA jika kamu memulai dari langkah kecil yang bisa diuji." },
  sun: { answer: "YA", condition: "Perjelas syaratnya lebih dulu", summary: "Matahari menunjukkan gerak dan kejernihan. Jawabannya YA, asalkan kamu menyebutkan syaratnya terlebih dahulu." },
};

const DRAW_COPY = {
  ja: {
    back: "タロット占いの選択へ戻る",
    questionLabel: "占いたいこと",
    questionPlaceholder: "迷っていることを書く",
    shuffle: "カードを混ぜる",
    shuffling: "Aliceがカードを混ぜています",
    choosePile: "直感でカードの山をひとつ選んでください",
    askAlice: "Aliceに読み解いてもらう",
    chooseOne: "カードを1枚選んでください",
    chooseThree: (count: number) => `カードを3枚選んでください　${count}/3`,
    talk: "この結果についてAliceと話す",
    retry: "もう一度占う",
    cutTitle: "デッキを3つの山に分けました",
    cutBody: "ひとつ選んで、カードを切ってください。",
    pileAria: (index: number) => `${index + 1}番目のカードの山を選ぶ`,
    selectOne: "心が引かれる1枚を選んでください。",
    selectThree: "心が引かれる3枚を選んでください。",
    cardAria: (index: number, selected: boolean) => `${index + 1}枚目のカード${selected ? "、選択済み" : ""}`,
    cardBackAlt: "伏せられたタロットカード",
    past: "過去",
    present: "現在",
    future: "これから",
    today: "今日のカード",
    cardAlt: (title: string) => `${title}のタロットカード`,
    upright: "正位置",
    readingTitle: "Aliceの読み解き",
    answerTitle: "カードからの答え",
    checkTitle: "確認したいこと",
    nextTitle: "次の一歩",
    moonCheck: "判断に必要な情報がすべて揃っているかを確かめて。",
    otherCheck: "自分が譲れない条件を、動く前にひとつ言葉にして。",
    moonNext: "今日は決めず、気になる点をひとつ質問してみて。",
    otherNext: "失敗しても戻れる大きさで、最初の一歩を試してみて。",
  },
  ko: {
    back: "타로 선택 화면으로 돌아가기",
    questionLabel: "카드에 묻고 싶은 것",
    questionPlaceholder: "망설이고 있는 일을 적어 주세요",
    shuffle: "카드 섞기",
    shuffling: "Alice가 카드를 섞고 있어요",
    choosePile: "직감을 따라 카드 더미 하나를 골라 주세요",
    askAlice: "Alice의 해석 보기",
    chooseOne: "카드 한 장을 골라 주세요",
    chooseThree: (count: number) => `카드 세 장을 골라 주세요　${count}/3`,
    talk: "이 결과로 Alice와 대화하기",
    retry: "다시 뽑기",
    cutTitle: "덱을 세 개의 더미로 나누었어요",
    cutBody: "카드 더미 하나를 골라 주세요.",
    pileAria: (index: number) => `${index + 1}번째 카드 더미 선택`,
    selectOne: "마음이 끌리는 한 장을 골라 주세요.",
    selectThree: "마음이 끌리는 세 장을 골라 주세요.",
    cardAria: (index: number, selected: boolean) => `${index + 1}번째 카드${selected ? ", 선택됨" : ""}`,
    cardBackAlt: "뒷면으로 놓인 타로 카드",
    past: "과거",
    present: "현재",
    future: "앞으로",
    today: "오늘의 카드",
    cardAlt: (title: string) => `${title} 타로 카드`,
    upright: "정방향",
    readingTitle: "Alice의 해석",
    answerTitle: "카드의 답",
    checkTitle: "확인할 점",
    nextTitle: "다음 한 걸음",
    moonCheck: "판단에 필요한 정보가 모두 갖춰졌는지 확인해 보세요.",
    otherCheck: "내가 양보할 수 없는 조건을 움직이기 전에 하나만 말로 정리해 보세요.",
    moonNext: "오늘은 결정하지 말고 마음에 걸리는 점을 하나 질문해 보세요.",
    otherNext: "실패해도 돌아올 수 있을 만큼 작게 첫걸음을 내디뎌 보세요.",
  },
  en: {
    back: "Back to tarot readings", questionLabel: "What would you like to ask?", questionPlaceholder: "Write down the decision you’re weighing", shuffle: "Shuffle the cards", shuffling: "Alice is shuffling the cards", choosePile: "Choose one pile by instinct", askAlice: "Ask Alice to read the cards", chooseOne: "Choose one card", chooseThree: (count: number) => `Choose three cards · ${count}/3`, talk: "Talk with Alice about this", retry: "Draw again", cutTitle: "The deck is now in three piles", cutBody: "Choose one to cut the deck.", pileAria: (index: number) => `Choose card pile ${index + 1}`, selectOne: "Choose the card that draws you in.", selectThree: "Choose the three cards that draw you in.", cardAria: (index: number, selected: boolean) => `Card ${index + 1}${selected ? ", selected" : ""}`, cardBackAlt: "Face-down tarot card", past: "Past", present: "Present", future: "What comes next", today: "Today's card", cardAlt: (title: string) => `${title} tarot card`, upright: "Upright", readingTitle: "Alice's reading", answerTitle: "The card's answer", checkTitle: "What to check", nextTitle: "Your next step", moonCheck: "Check whether you have all the information needed to decide.", otherCheck: "Name one condition you cannot compromise before you act.", moonNext: "Do not decide today; ask one question about what still concerns you.", otherNext: "Try a first step small enough that you can safely change course.",
  },
  id: {
    back: "Kembali ke pilihan tarot", questionLabel: "Apa yang ingin kamu tanyakan?", questionPlaceholder: "Tuliskan keputusan yang sedang kamu pertimbangkan", shuffle: "Kocok kartu", shuffling: "Alice sedang mengocok kartu", choosePile: "Pilih satu tumpukan berdasarkan intuisimu", askAlice: "Minta Alice membaca kartu", chooseOne: "Pilih satu kartu", chooseThree: (count: number) => `Pilih tiga kartu · ${count}/3`, talk: "Bicara dengan Alice tentang hasil ini", retry: "Tarik lagi", cutTitle: "Dek dibagi menjadi tiga tumpukan", cutBody: "Pilih satu untuk memotong dek.", pileAria: (index: number) => `Pilih tumpukan kartu ${index + 1}`, selectOne: "Pilih kartu yang paling menarikmu.", selectThree: "Pilih tiga kartu yang paling menarikmu.", cardAria: (index: number, selected: boolean) => `Kartu ${index + 1}${selected ? ", dipilih" : ""}`, cardBackAlt: "Kartu tarot tertutup", past: "Masa lalu", present: "Masa kini", future: "Yang akan datang", today: "Kartu hari ini", cardAlt: (title: string) => `Kartu tarot ${title}`, upright: "Tegak", readingTitle: "Pembacaan Alice", answerTitle: "Jawaban kartu", checkTitle: "Hal yang perlu diperiksa", nextTitle: "Langkah berikutnya", moonCheck: "Periksa apakah semua informasi yang diperlukan untuk memutuskan sudah tersedia.", otherCheck: "Sebutkan satu syarat yang tidak dapat kamu kompromikan sebelum bertindak.", moonNext: "Jangan memutuskan hari ini; ajukan satu pertanyaan tentang hal yang masih mengganggumu.", otherNext: "Coba langkah pertama yang cukup kecil agar kamu dapat mengubah arah dengan aman.",
  },
} as const;

const SELECTABLE_CARDS = [
  { rotate: -9, top: 12 },
  { rotate: -4, top: 4 },
  { rotate: 0, top: 0 },
  { rotate: 4, top: 4 },
  { rotate: 9, top: 12 },
] as const;

export default function TarotDrawExperience({
  mode,
  locale = "ja",
  previewMode = false,
  theme,
  upgradeOffer,
  typeNote,
}: {
  mode: TarotMode;
  locale?: TarotLocale;
  previewMode?: boolean;
  theme?: TarotTheme;
  // 完全版を買っていて結果アップグレードはまだの人だけに渡す (日本語)。占い結果のあとに Alice の誘いを出す。
  upgradeOffer?: UnmeiUpgradeOffer;
  // その人のタイプの一言 (日本語のテーマ別3枚引き)。性格が分からない人には渡さない。
  typeNote?: TarotTypeNote | null;
}) {
  const config = tarotModes(locale)[mode];
  const copy = DRAW_COPY[locale];
  const [phase, setPhase] = useState<Phase>("ready");
  const [deck, setDeck] = useState<number[]>([]);
  const [question, setQuestion] = useState("");
  const [selectedCards, setSelectedCards] = useState<number[]>([]);
  const [loadedRoomScenes, setLoadedRoomScenes] = useState<Record<string, boolean>>({});
  const [isReading, setIsReading] = useState(false);
  const [readingReady, setReadingReady] = useState(false);
  const phaseTimer = useRef<number | null>(null);
  // 日本語と韓国語は Alice の占い部屋 (没入型) で進める。
  const roomLocale = roomLocaleOf(locale);
  const room = roomLocale ? ROOM_COPY[roomLocale] : null;
  const needsQuestion = mode === "yes-no";
  const canStart = !needsQuestion || question.trim().length > 0;
  const selectionComplete = selectedCards.length === config.selectionCount;
  const singleCard = HIDDEN_CARDS[selectedCards[0] ?? 2];
  const roomScene = phase === "cutting" ? "cut" : phase === "selecting" || phase === "revealed" ? "select" : "shuffle";
  const visibleRoomScene = loadedRoomScenes[roomScene] ? roomScene : "shuffle";

  useEffect(() => {
    return () => {
      if (phaseTimer.current !== null) window.clearTimeout(phaseTimer.current);
    };
  }, []);

  // 占い結果のあとの Alice の誘いは、日本語の占い部屋で、対象の人にだけ出す。
  const showUpgradeInvite = phase === "revealed" && roomLocale === "ja" && Boolean(upgradeOffer);
  // 誘いが出た回数 (占い結果を出すたびに1回)。押した回数は ResultUpgradeChatLauncher が数える。
  useEffect(() => {
    if (!showUpgradeInvite || upgradeOffer?.preview) return;
    trackViaApi("result_upgrade_entry_shown", { placement: "tarot", tarot_mode: mode, tarot_theme: theme ?? "none" });
  }, [showUpgradeInvite, upgradeOffer?.preview, mode, theme]);

  function startShuffle() {
    if (!canStart || phase !== "ready") return;
    setSelectedCards([]);
    if (theme) {
      const shuffled = ARCANA.map((_, index) => index);
      for (let index = shuffled.length - 1; index > 0; index--) {
        const swap = Math.floor(Math.random() * (index + 1));
        [shuffled[index], shuffled[swap]] = [shuffled[swap], shuffled[index]];
      }
      setDeck(shuffled);
    }
    setPhase("shuffling");
    phaseTimer.current = window.setTimeout(() => setPhase("cutting"), 1_350);
  }

  function cutDeck(pile: number) {
    if (phase !== "cutting") return;
    if (theme) {
      const offset = Math.floor(pile * deck.length / 3);
      setDeck([...deck.slice(offset), ...deck.slice(0, offset)]);
    }
    setPhase("selecting");
  }

  function revealReading() {
    if (phase !== "selecting" || !readingReady || isReading) return;
    setPhase("revealed");
  }

  function toggleCard(index: number) {
    if (isReading || readingReady || phase !== "selecting") return;
    if (!selectedCards.includes(index) && selectionComplete) return;
    const nextCards = selectedCards.includes(index)
      ? selectedCards.filter(value => value !== index)
      : [...selectedCards, index];
    setSelectedCards(nextCards);
    if (roomLocale && nextCards.length === config.selectionCount) {
      setIsReading(true);
      phaseTimer.current = window.setTimeout(() => {
        setIsReading(false);
        setReadingReady(true);
      }, 5_000);
    }
  }

  function reset() {
    if (phaseTimer.current !== null) window.clearTimeout(phaseTimer.current);
    setIsReading(false);
    setReadingReady(false);
    setSelectedCards([]);
    setPhase("ready");
    if (needsQuestion) setQuestion("");
  }

  if (roomLocale && room) {
    return (
      <main className={`${styles.room} ${phase === "revealed" ? styles.roomRevealed : ""}`}>
        <div className={styles.roomBackdrop}>
          {ROOM_SCENES.map(scene => (
            <div key={scene.id} aria-hidden={visibleRoomScene !== scene.id} className={`${styles.roomScene} ${visibleRoomScene === scene.id ? styles.roomSceneActive : ""}`}>
              <Image src={scene.src} alt={visibleRoomScene === scene.id ? room.sceneAlt[scene.id] : ""} fill priority={scene.id === "shuffle"} loading={scene.id === "shuffle" ? undefined : "eager"} onLoad={() => setLoadedRoomScenes(current => current[scene.id] ? current : { ...current, [scene.id]: true })} sizes="(min-width: 768px) 760px, 100vw" className={styles.roomImage} />
            </div>
          ))}
        </div>
        <div className={styles.roomContent}>
          <header className={styles.roomHeader}>
            <Link href={`${room.pathPrefix}/tarot${previewMode ? "/dev-preview" : ""}`} aria-label={copy.back} className={styles.roomBack}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m15 18-6-6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </Link>
            <div className="text-center"><h1 className="text-[24px] font-bold tracking-wide md:text-[30px]">{theme ? room.themeTitle(tarotThemes(roomLocale)[theme].title) : config.title}</h1></div>
            <span aria-hidden="true" className="w-10" />
          </header>
          {phase !== "cutting" && phase !== "selecting" && !(theme && phase === "revealed") && <div aria-live="polite" className={styles.roomGuide}>
            <p className={styles.roomSpeaker}>Alice</p>
            <p className={styles.roomDialogue}>{phase === "ready" ? <>{room.readyLines[0]}<br />{room.readyLines[1]}</> : guideMessage(phase, locale)}</p>
          </div>}
          <div className={styles.roomTable}>
            {needsQuestion && phase === "ready" ? (
              <div className={styles.roomQuestion}>
                <label htmlFor="tarot-question" className="text-[13px] font-black">{copy.questionLabel}</label>
                <textarea id="tarot-question" maxLength={200} value={question} onChange={event => setQuestion(event.target.value)} placeholder={copy.questionPlaceholder} className="mt-2 min-h-24 w-full resize-y rounded-2xl border border-[#DECDE8] bg-white/90 px-4 py-3 text-[16px] leading-relaxed text-[#574565] outline-none focus:border-[#9575B5] focus:ring-2 focus:ring-[#D6C1E8]" />
                <p className="mt-1 text-right text-[10px]">{question.length}/200</p>
              </div>
            ) : phase === "revealed" ? (
              <div className={theme ? "w-full" : styles.roomReading}>{theme ? (
                <ThemeReading theme={theme} cards={selectedCards.map(index => deck[index])} locale={roomLocale} typeNote={roomLocale === "ja" ? typeNote : null} />
              ) : (
                <ResultStage mode={mode} card={singleCard} question={question.trim()} locale={locale} />
              )}</div>
            ) : (
              <RitualStage phase={phase} selectionCount={config.selectionCount} selectedCards={selectedCards} onCut={cutDeck} onToggle={toggleCard} locale={locale} immersive />
            )}
            <div className={styles.roomActions}>
              {phase === "ready" ? (
                <button type="button" disabled={!canStart} onClick={startShuffle} className={styles.roomAction}><span aria-hidden="true" className="mb-1 text-base">✧</span>{copy.shuffle}</button>
              ) : phase === "shuffling" ? (
                <button type="button" disabled className={styles.roomAction}><span aria-hidden="true" className="mb-1 text-base">✧</span>{copy.shuffling}</button>
              ) : phase === "cutting" ? (
                null
              ) : phase === "selecting" ? (
                isReading ? (
                  <div role="status" className={styles.roomAction}>
                    <span aria-hidden="true" className="mb-1 text-base motion-safe:animate-pulse">✧</span>
                    {room.readingLines[0]}<br />{room.readingLines[1]}
                  </div>
                ) : (
                  <button type="button" disabled={!readingReady} onClick={revealReading} className={`${styles.roomAction} ${readingReady ? styles.roomActionReady : ""}`}><span aria-hidden="true" className="mb-1 text-base">✧</span>{readingReady ? room.viewResult : `${selectedCards.length} / ${config.selectionCount}`}</button>
                )
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <Link href={`${room.pathPrefix}/hoshiyomi`} className={styles.roomAction}><span aria-hidden="true" className="mb-1 text-base">✧</span>{copy.talk}</Link>
                  <button type="button" onClick={reset} className={styles.roomAction}><span aria-hidden="true" className="mb-1 text-base">✧</span>{copy.retry}</button>
                </div>
              )}
            </div>
            {showUpgradeInvite ? (
              <UnmeiUpgradeInvite offer={upgradeOffer} locale="ja" placement="tarot" className="mt-12 md:mt-16" />
            ) : null}
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-[calc(100dvh-56px)] bg-white px-4 py-8 text-[#2E2E5C] md:px-8 md:py-12">
      <div className="mx-auto max-w-[900px]">
        <div className="flex items-center justify-between">
          <Link
            href={
              previewMode
                ? `${locale === "ko" ? "/ko" : locale === "en" ? "/en" : locale === "id" ? "/id" : ""}/tarot/dev-preview`
                : `${locale === "ko" ? "/ko" : locale === "en" ? "/en" : locale === "id" ? "/id" : ""}/tarot`
            }
            aria-label={copy.back}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[#2E2E5C]/8 bg-white text-[#2E2E5C] shadow-sm transition hover:bg-[#F0EDFF]"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="m15 18-6-6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
          <div className="text-center">
            <p className="text-[10px] font-black tracking-[0.16em] text-[#8A78CF]">ALICE TAROT</p>
            <h1 className="mt-1 text-[23px] font-black md:text-[28px]">{config.title}</h1>
          </div>
          <div aria-hidden="true" className="h-11 w-11" />
        </div>

        <p className="mx-auto mt-4 max-w-[480px] text-center text-[13px] font-bold leading-relaxed text-[#2E2E5C]/50 md:text-[14px]">
          {config.lead}
        </p>

        <div className="mx-auto mt-7 flex max-w-[650px] items-center gap-3">
          <div className={`${styles.aliceFloat} relative h-16 w-16 flex-none overflow-hidden rounded-full bg-[#F0EDFF] ring-2 ring-white shadow-sm`}>
            <Image
              src="/mascot/hoshiyomi-alice-avatar-transparent.png"
              alt="Alice"
              fill
              sizes="64px"
              className="object-contain"
            />
          </div>
          <div aria-live="polite" className="flex-1 rounded-[22px] rounded-bl-md border border-[#2E2E5C]/8 bg-white px-4 py-3.5 shadow-sm md:px-5">
            <p className="text-[10px] font-black tracking-[0.08em] text-[#6A58B5]">Alice</p>
            <p className="mt-1 text-[13px] font-bold leading-relaxed text-[#2E2E5C]/70 md:text-[14px]">
              {guideMessage(phase, locale)}
            </p>
          </div>
        </div>

        {needsQuestion && phase === "ready" ? (
          <div className="mx-auto mt-6 max-w-[650px]">
            <label htmlFor="tarot-question" className="text-[13px] font-black">
              {copy.questionLabel}
            </label>
            <textarea
              id="tarot-question"
              maxLength={200}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder={copy.questionPlaceholder}
              className="mt-2 min-h-28 w-full resize-none rounded-[18px] border border-[#2E2E5C]/10 bg-white px-4 py-3 text-[14px] font-medium leading-relaxed outline-none placeholder:text-[#2E2E5C]/25 focus:border-[#7D6BD0]/45 focus:ring-4 focus:ring-[#7D6BD0]/8"
            />
            <p className="mt-1 text-right text-[10px] font-bold text-[#2E2E5C]/30">{question.length}/200</p>
          </div>
        ) : null}

        {phase === "revealed" ? (
          <ResultStage mode={mode} card={singleCard} question={question.trim()} locale={locale} />
        ) : (
          <RitualStage
            phase={phase}
            selectionCount={config.selectionCount}
            selectedCards={selectedCards}
            onCut={() => setPhase("selecting")}
            onToggle={toggleCard}
            locale={locale}
          />
        )}

        <div className="mx-auto mt-6 max-w-[650px]">
          {phase === "ready" ? (
            <PrimaryAction disabled={!canStart} onClick={startShuffle}>
              {copy.shuffle}
            </PrimaryAction>
          ) : phase === "shuffling" ? (
            <PrimaryAction disabled onClick={() => undefined}>
              {copy.shuffling}
            </PrimaryAction>
          ) : phase === "cutting" ? (
            <p className="text-center text-[12px] font-bold text-[#2E2E5C]/45">{copy.choosePile}</p>
          ) : phase === "selecting" ? (
            <PrimaryAction disabled={!selectionComplete} onClick={() => setPhase("revealed")}>
              {selectionComplete
                ? copy.askAlice
                : config.selectionCount === 1
                  ? copy.chooseOne
                  : copy.chooseThree(selectedCards.length)}
            </PrimaryAction>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <Link
                href={locale === "ko" ? "/ko/hoshiyomi" : locale === "en" ? "/en/hoshiyomi" : locale === "id" ? "/id/hoshiyomi" : "/hoshiyomi"}
                className="flex min-h-13 items-center justify-center rounded-2xl bg-[#5B5BEF] px-5 py-3 text-center text-[14px] font-black text-white shadow-[0_10px_22px_rgba(91,91,239,0.22)] transition hover:bg-[#4D4DD7]"
              >
                {copy.talk}
              </Link>
              <button
                type="button"
                onClick={reset}
                className="min-h-13 rounded-2xl border border-[#2E2E5C]/10 bg-white px-5 py-3 text-[14px] font-black text-[#6A58B5] transition hover:bg-[#F0EDFF]"
              >
                {copy.retry}
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

function RitualStage({
  immersive = false,
  phase,
  selectionCount,
  selectedCards,
  onCut,
  onToggle,
  locale,
}: {
  immersive?: boolean;
  phase: Phase;
  selectionCount: number;
  selectedCards: number[];
  onCut: (pile: number) => void;
  onToggle: (index: number) => void;
  locale: TarotLocale;
}) {
  const copy = DRAW_COPY[locale];
  return (
    <section className={immersive ? styles.tableStage : "relative mx-auto mt-7 flex min-h-[350px] max-w-[650px] items-center justify-center overflow-hidden rounded-[28px] border border-[#6D91D8]/35 bg-[#071B45] px-3 py-8 shadow-[0_18px_45px_rgba(7,27,69,0.22)] md:min-h-[390px] md:px-6"}>
      {!immersive && <Image
        src="/tarot/reading-cloth.webp"
        alt=""
        fill
        sizes="650px"
        className="pointer-events-none object-cover opacity-[0.16]"
      />}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(69,114,205,0.26),transparent_58%)]" />

      {phase === "cutting" ? (
        <div className="relative z-10 w-full text-center">
          <p aria-live="polite" className="text-[17px] font-black text-white">{immersive ? ROOM_COPY[locale === "ko" ? "ko" : "ja"].choosePile : copy.cutTitle}</p>
          {!immersive && <p className="mt-2 text-[12px] font-bold text-[#BFD0FF]">{copy.cutBody}</p>}
          <div className={immersive ? "mt-6 grid grid-cols-3 gap-4 px-2 md:gap-8" : "mt-9 flex items-center justify-center gap-6 md:gap-10"}>
            {[0, 1, 2].map((index) => (
              <button
                key={index}
                type="button"
                aria-label={copy.pileAria(index)}
                onClick={() => onCut(index)}
                className={`group relative transition hover:-translate-y-2 active:scale-95 ${immersive ? styles.roomPile : "h-[112px] w-[74px]"}`}
              >
                <span className="absolute left-2 top-0 h-[98px] w-[65px] rotate-[4deg] rounded-lg border border-[#8FC9FF]/70 bg-[#173C7E]" />
                <span className="absolute left-1 top-1 h-[98px] w-[65px] rotate-[2deg] rounded-lg border border-[#8FC9FF]/70 bg-[#2458B8]" />
                <Image src={CARD_BACK} alt="" width={1024} height={1536} className="relative h-[98px] w-[65px] rounded-lg border border-[#8FC9FF]/70 object-cover shadow-lg" />
              </button>
            ))}
          </div>
        </div>
      ) : phase === "selecting" ? (
        <div className="relative z-10 w-full text-center">
          <p className="text-[15px] font-black text-white">
            {immersive ? ROOM_COPY[locale === "ko" ? "ko" : "ja"].chooseCards(selectionCount) : selectionCount === 1 ? copy.selectOne : copy.selectThree}
          </p>
          <div className={immersive ? styles.roomCardSpread : "mt-10 flex min-h-[145px] items-center justify-center gap-0 sm:gap-2"}>
            {SELECTABLE_CARDS.map((card, index) => {
              const selected = selectedCards.includes(index);
              return (
                <button
                  key={index}
                  type="button"
                  aria-label={copy.cardAria(index, selected)}
                  aria-pressed={selected}
                  onClick={() => onToggle(index)}
                  className="relative -mx-0.5 h-[132px] w-[76px] transition duration-200 hover:-translate-y-2 active:scale-95 sm:mx-0"
                  style={{ transform: `translateY(${selected ? -14 : card.top}px) rotate(${card.rotate}deg)` }}
                >
                  <Image
                    src={CARD_BACK}
                    alt={copy.cardBackAlt}
                    width={1024}
                    height={1536}
                    className={`h-[116px] w-[76px] rounded-[9px] border object-cover ${selected ? "border-white shadow-[0_12px_28px_rgba(143,201,255,0.58)]" : "border-[#8FC9FF]/65 shadow-lg"}`}
                  />
                  {selected ? (
                    <span className="absolute -bottom-0.5 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#5B5BEF] text-sm font-black text-white">✓</span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : immersive ? (
        <div aria-hidden="true" className={`${styles.tableMagic} ${phase === "shuffling" ? styles.tableMagicShuffling : ""}`}>
          <span>✧</span><span>✦</span><span>✧</span>
        </div>
      ) : (
        <div className={`${phase === "shuffling" ? styles.shuffleDeck : ""} ${immersive ? styles.tableDeck : ""} relative z-10 flex h-[270px] w-[190px] items-center justify-center`}>
          <div aria-hidden="true" className="absolute h-[258px] w-[184px] rounded-[20px] border border-[#8FC9FF]/35 bg-[#173C7E]/40" />
          <div aria-hidden="true" className="absolute h-[222px] w-[148px] translate-x-3 -translate-y-2 rotate-[5deg] rounded-[14px] bg-[#173C7E]" />
          <div aria-hidden="true" className="absolute h-[222px] w-[148px] translate-x-1.5 -translate-y-1 rotate-[2deg] rounded-[14px] bg-[#2458B8]" />
          <Image
            src={CARD_BACK}
            alt={copy.cardBackAlt}
            width={1024}
            height={1536}
            priority
            className="relative h-[222px] w-[148px] rounded-[14px] border border-[#8FC9FF]/70 object-cover shadow-[0_16px_34px_rgba(0,0,0,0.38)]"
          />
        </div>
      )}
    </section>
  );
}

const READING_OPENERS = [
  "気になることがあるのに、初めてだからと後回しにしたこと、なかった？",
  "誰かに頼んだり、手元にあるものを使ったりすれば進みそうなのに、一人で抱えていたことはない？",
  "その場では大丈夫と言ったけど、あとになって違和感が残ったことはない？",
  "目の前の用事を優先して、本当は時間をかけたいことを後回しにしてなかった？",
  "どこまで引き受けるか決めないまま、気づいたら負担が増えていたことはない？",
  "いつものやり方を続けながら、ほかの人ならどうするんだろうと思ったことはない？",
  "どっちも大切にしたくて、返事を決められなかったことはない？",
  "やることがいくつも重なって、どれから手をつけるか迷ったことはない？",
  "ちゃんと伝えたい気持ちが強くて、つい言い方がきつくなったことはない？",
  "人の意見を聞くほど、自分がどうしたいか分からなくなったことはない？",
  "予定が急に変わって、そのあと何から始めるか迷ったことはない？",
  "選んだあとに、どうしてそっちにしたんだろうと考え直したことはない？",
  "同じことを何度考えても、答えが出なかったことはない？",
  "もう役目を終えたやり方を、慣れているから続けていたことはない？",
  "相手や周りに合わせているうちに、自分のペースが分からなくなったことはない？",
  "やめたほうが楽だと分かっていても、つい繰り返してしまうことはない？",
  "当たり前だと思っていた前提が崩れて、急に迷ったことはない？",
  "少し楽しみなことが浮かんだのに、忙しさに流されて忘れかけていない？",
  "相手のひと言や曖昧な返事が気になって、いろいろ想像してしまったことはない？",
  "遠回しに伝えたせいで、言いたかったことが伝わらなかったことはない？",
  "前に一度あきらめたことが、最近また気になっていない？",
  "何かをやり終えたのに、振り返る間もなく次へ進んだことはない？",
] as const;

const ARCANA_ART: Partial<Record<number, string>> = {
  17: CARD_ART.star,
  18: CARD_ART.moon,
  19: CARD_ART.sun,
};

const READING_EXAMPLES = [
  "気になっていることを、まずは10分だけ試してみよう。続けたいかどうかは、そのあとで決めても大丈夫。",
  "一人で考えて止まっていたら、頼れそうな人を一人思い浮かべてみて。「ここだけ相談してもいい？」と声をかけるところからでいいよ。",
  "返事をする前に、今の気持ちを一行だけ書いてみて。書いているうちに、自分が引っかかっていたことが見えてくるかもしれないね。",
  "大切にしたいことのために、今日の予定を少し空けてみよう。短い時間でも、ちゃんと向き合えた感覚が残ると思う。",
  "「ここまではできるけど、ここからは相談したい」と、引き受けられる範囲を伝えてみて。相手も、あなたに何を頼めるか分かりやすくなるよ。",
  "信頼している人に「あなたならどうする？」と聞いてみよう。その答えの中に、自分にも試せそうな工夫があるかもしれない。",
  "迷っている選択肢それぞれに、選びたい理由を一つ書いてみて。人に説明するつもりで言葉にすると、大切にしたいものが見えやすいよ。",
  "あれもこれも気になるときは、「今日はこれを進めたい」と一つ決めてみよう。最初にやることが決まるだけでも、取りかかりやすくなるよ。",
  "伝えにくいことがあるなら、「私はこうしてもらえると助かる」と話してみて。落ち着いて希望を伝えると、相手もどう応えたらいいか考えやすくなるはず。",
  "少しだけ通知を閉じて、「本当はどうしたい？」と自分に聞いてみよう。すぐに答えが出なくても、思いついたことをメモしておけばいいよ。",
  "予定どおりに進まないときは、今の自分にできそうなことを一つ探してみて。小さな用事を片づけるだけでも、次の動きを考える余裕ができるかも。",
  "選択肢を比べるときは、かかる時間や自分の負担など、同じ項目で見てみよう。なんとなくの迷いを、相談できる言葉にしやすくなるよ。",
  "「相手からは、この場面がどう見えているかな」と考えてみよう。自分には当たり前だったことを、一言説明すると伝わる場合もあるよ。",
  "なんとなく続けていることを一つ、休んでみてもよさそう。空いた時間に何をしたくなるか、自分の気持ちを確かめてみて。",
  "頑張る日と休む日の差が大きいなら、少し控えめな予定を立ててみよう。明日も同じくらいできそう、と思える量を探してみてね。",
  "つい繰り返してしまうことには、どんな気持ちのときに手が伸びるのか、気づいたらメモしてみて。きっかけが分かると、別の過ごし方も探しやすくなるよ。",
  "「これは絶対に必要」と思っている条件を一つ、確かめてみよう。実際に聞いてみると、思っていたより調整できることがあるかもしれない。",
  "これからやってみたいことを、一つ書いてみて。小さなことでも大丈夫。「そのために今できることは何かな」と考えてみると、最初の一歩を決めやすくなるよ。",
  "気になることを、実際に聞いた言葉と、自分が想像したことに分けてみて。分からないところは、落ち着いたときに一つずつ確かめていこう。",
  "うれしかったことや助かったことがあれば、短くそのまま伝えてみよう。「あのとき、ありがとう」の一言が、話しやすいきっかけになるかも。",
  "以前うまくいったとき、何が助けになったか思い出してみよう。そのときの工夫を、今の状況に合わせて一つ試してみて。",
  "ここまでにできたことを、三つだけ書いてみよう。やり残したことも整理しておくと、どこで一区切りにするか決めやすくなるよ。",
] as const;

// テーマ別読み解きの文言。日本語と韓国語は同じ構成 (3枚 → 3段落) で、文だけ切り替える。
const THEME_READING_COPY = {
  ja: {
    openers: READING_OPENERS as readonly string[],
    examples: READING_EXAMPLES as readonly string[],
    reassurance: {
      love: "相手を大切に思うほど、何気ないやりとりも気になることがあるよね。あとから言いたいことが浮かぶ日もあると思う。",
      work: "その場ではなんとか進められても、あとで「あれでよかったかな」と考えることってあるよね。忙しいと、自分の気持ちを確かめる時間も取りにくいと思う。",
      friendship: "仲のいい相手でも、言葉を選んだり、遠慮したりすることはあるよね。家に帰ってから、あの会話がふと気になる日もあると思う。",
    },
    topic: { love: "恋愛で、", work: "仕事で、", friendship: "友達との間で、" },
    resultTitle: (title: string) => `${title}の占い結果`,
    drawnAria: "引いた3枚",
    cardNumber: (n: number) => `${n}枚目`,
    positions: ["最近のこと", "見直すヒント", "次の一歩"],
    second: (name: string) => `2枚目は「${name}」。`,
    third: (name: string) => `3枚目は「${name}」。こちらも試してみてほしいな。`,
  },
  ko: {
    openers: KO_READING_OPENERS as readonly string[],
    examples: KO_READING_EXAMPLES as readonly string[],
    reassurance: {
      love: " 상대를 소중히 생각할수록 사소한 대화도 마음에 걸릴 때가 있죠. 나중에야 하고 싶은 말이 떠오르는 날도 있을 거예요.",
      work: " 그 자리에서는 어떻게든 해냈어도, 나중에 ‘그게 맞았을까’ 하고 생각할 때가 있죠. 바쁘면 내 마음을 확인할 시간도 내기 어려워요.",
      friendship: " 친한 사이여도 말을 고르거나 조심스러울 때가 있죠. 집에 돌아와서 그 대화가 문득 마음에 걸리는 날도 있을 거예요.",
    },
    topic: { love: "연애에서, ", work: "일에서, ", friendship: "친구 사이에서, " },
    resultTitle: (title: string) => `${title} 타로 결과`,
    drawnAria: "뽑은 세 장",
    cardNumber: (n: number) => `${n}번째 카드`,
    positions: ["최근의 일", "다시 살펴볼 힌트", "다음 한 걸음"],
    second: (name: string) => `두 번째 카드는 ‘${name}’. `,
    third: (name: string) => `세 번째 카드는 ‘${name}’. 이것도 한번 해 보면 좋겠어요. `,
  },
} as const;

function ThemeReading({ theme, cards, locale, typeNote }: { theme: TarotTheme; cards: number[]; locale: TarotRoomLocale; typeNote?: TarotTypeNote | null }) {
  const copy = THEME_READING_COPY[locale];
  const themeTitle = tarotThemes(locale)[theme].title;

  return (
    <section aria-label={copy.resultTitle(themeTitle)} className="overflow-hidden rounded-[24px] bg-[#faf2df] text-[#342d3d]">
      <ol aria-label={copy.drawnAria} className="grid grid-cols-3 gap-2 px-3 py-4 text-center sm:gap-4 sm:px-6">
        {cards.map((card, index) => (
          <li key={card} className="min-w-0">
            <span className="text-xs font-bold text-[#765527]">{copy.cardNumber(index + 1)}</span>
            <div className="relative mx-auto my-2 aspect-[2/3] w-full max-w-28 overflow-hidden rounded-[10px] border border-[#2E2E5C]/10 shadow-[0_10px_24px_rgba(46,46,92,0.12)]">
              <Image
                src={ARCANA_ART[card] ?? `/tarot/arcana/${card}.webp`}
                alt=""
                fill
                sizes="112px"
                className="object-contain"
              />
            </div>
            <span className="block text-sm font-bold">{arcanaName(locale, card)}</span>
            <span className="block text-xs text-[#765527]">{copy.positions[index]}</span>
          </li>
        ))}
      </ol>
      <div className="mx-5 border-t border-[#765527]/20 pb-7 pt-5 sm:mx-8">
        <h2 className="text-lg font-bold">{copy.resultTitle(themeTitle)}</h2>
        <p className="mt-3 text-[15px] leading-7 text-[#51483e]">
          {copy.topic[theme]}{copy.openers[cards[0]]}
          {copy.reassurance[theme]}
        </p>
        <p className="mt-4 text-[15px] leading-7 text-[#51483e]">
          {copy.second(arcanaName(locale, cards[1]))}{copy.examples[cards[1]]}
        </p>
        <p className="mt-4 text-[15px] leading-7 text-[#51483e]">
          {copy.third(arcanaName(locale, cards[2]))}{copy.examples[cards[2]]}
        </p>
        {typeNote ? (
          <p className="mt-4 text-[15px] leading-7 text-[#51483e]">{typeNote.text}</p>
        ) : null}
      </div>
    </section>
  );
}

function ResultStage({
  mode,
  card,
  question,
  locale,
}: {
  mode: TarotMode;
  card: CardName;
  question: string;
  locale: TarotLocale;
}) {
  const copy = DRAW_COPY[locale];
  return (
    <section className={`${styles.reveal} mx-auto mt-7 max-w-[760px] rounded-[28px] border border-[#2E2E5C]/8 bg-white p-5 shadow-[0_16px_45px_rgba(46,46,92,0.08)] md:p-8`}>
      {mode === "three" ? (
        <div className="grid grid-cols-3 gap-3 md:gap-5">
          <ArtCard card="moon" label={copy.past} locale={locale} />
          <ArtCard card="star" label={copy.present} locale={locale} />
          <ArtCard card="sun" label={copy.future} locale={locale} />
        </div>
      ) : mode === "yes-no" ? (
        <YesNoResult card={card} question={question} locale={locale} />
      ) : (
        <div className="mx-auto max-w-[220px]">
          <ArtCard card={card} label={copy.today} locale={locale} large />
        </div>
      )}

      <AliceReading mode={mode} card={card} locale={locale} />
    </section>
  );
}

function ArtCard({
  card,
  label,
  locale,
  large = false,
}: {
  card: CardName;
  label: string;
  locale: TarotLocale;
  large?: boolean;
}) {
  const copy = DRAW_COPY[locale];
  const info = (locale === "id" ? ID_CARD_INFO : locale === "ko" ? KO_CARD_INFO : locale === "en" ? EN_CARD_INFO : CARD_INFO)[card];
  return (
    <div className="text-center">
      <p className="mb-2 text-[10px] font-black tracking-[0.1em] text-[#2E2E5C]/40 md:text-[11px]">{label}</p>
      <Image
        src={CARD_ART[card]}
        alt={copy.cardAlt(info.title)}
        width={1024}
        height={1536}
        sizes={large ? "220px" : "(min-width: 768px) 165px, 28vw"}
        className={`mx-auto h-auto rounded-[10px] border border-[#2E2E5C]/10 object-cover shadow-[0_10px_24px_rgba(46,46,92,0.12)] ${large ? "w-[190px] md:w-[220px]" : "w-full max-w-[165px]"}`}
      />
      <p className={`${large ? "mt-4 text-[18px]" : "mt-3 text-[13px] md:text-[15px]"} font-black`}>{info.title}</p>
      <p className="mt-1 text-[10px] font-bold text-[#2E2E5C]/38">{copy.upright}</p>
    </div>
  );
}

function YesNoResult({ card, question, locale }: { card: CardName; question: string; locale: TarotLocale }) {
  const copy = DRAW_COPY[locale];
  const reading = (locale === "id" ? ID_YES_NO_READINGS : locale === "ko" ? KO_YES_NO_READINGS : locale === "en" ? EN_YES_NO_READINGS : YES_NO_READINGS)[card];
  const info = (locale === "id" ? ID_CARD_INFO : locale === "ko" ? KO_CARD_INFO : locale === "en" ? EN_CARD_INFO : CARD_INFO)[card];
  return (
    <div>
      <p className="mx-auto mb-5 max-w-[520px] text-center text-[12px] font-bold leading-relaxed text-[#2E2E5C]/45">
        {locale === "en" ? `“${question}”` : `「${question}」`}
      </p>
      <div className="mx-auto flex max-w-[430px] items-center justify-center gap-6 rounded-[22px] bg-[#F8F7FD] p-4 md:gap-9 md:p-5">
        <Image src={CARD_ART[card]} alt={copy.cardAlt(info.title)} width={1024} height={1536} className="h-auto w-[105px] rounded-[9px] shadow-md md:w-[125px]" />
        <div className="text-center">
          <p className="text-[31px] font-black tracking-[0.08em] text-[#6A58B5] md:text-[38px]">{reading.answer}</p>
          <p className="mt-2 max-w-[155px] text-[13px] font-black leading-relaxed">{reading.condition}</p>
          <p className="mt-3 text-[10px] font-bold text-[#2E2E5C]/38">{info.title} · {copy.upright}</p>
        </div>
      </div>
    </div>
  );
}

function AliceReading({ mode, card, locale }: { mode: TarotMode; card: CardName; locale: TarotLocale }) {
  const copy = DRAW_COPY[locale];
  const singleReadings = locale === "id" ? ID_SINGLE_READINGS : locale === "ko" ? KO_SINGLE_READINGS : locale === "en" ? EN_SINGLE_READINGS : SINGLE_READINGS;
  const threeReading = locale === "id" ? ID_THREE_READING : locale === "ko" ? KO_THREE_READING : locale === "en" ? EN_THREE_READING : THREE_READING;
  const yesNoReadings = locale === "id" ? ID_YES_NO_READINGS : locale === "ko" ? KO_YES_NO_READINGS : locale === "en" ? EN_YES_NO_READINGS : YES_NO_READINGS;
  const reading = mode === "three" ? threeReading : singleReadings[card];
  const summary = mode === "yes-no" ? yesNoReadings[card].summary : reading.summary;
  const details =
    mode === "yes-no"
      ? [
          { title: copy.answerTitle, text: summary },
          { title: copy.checkTitle, text: card === "moon" ? copy.moonCheck : copy.otherCheck },
          { title: copy.nextTitle, text: card === "moon" ? copy.moonNext : copy.otherNext },
        ]
      : reading.details;

  return (
    <div className="mt-7 rounded-[24px] border border-[#7D6BD0]/12 bg-[#FBFAFF] p-5 md:mt-9 md:p-7">
      <div className="flex items-center gap-3">
        <div className="relative h-11 w-11 overflow-hidden rounded-full bg-[#F0EDFF]">
          <Image src="/mascot/hoshiyomi-alice-avatar-transparent.png" alt="" fill sizes="44px" className="object-contain" />
        </div>
        <div>
          <p className="text-[10px] font-black tracking-[0.1em] text-[#8A78CF]">ALICE READING</p>
          <p className="text-[14px] font-black">{copy.readingTitle}</p>
        </div>
      </div>
      <p className="mt-4 whitespace-pre-line text-[14px] font-bold leading-[1.9] text-[#2E2E5C]/72 md:text-[15px]">{summary}</p>
      <div className="mt-5 divide-y divide-[#2E2E5C]/8 border-t border-[#2E2E5C]/8">
        {details.map((detail) => (
          <div key={detail.title} className="py-4">
            <p className="text-[11px] font-black text-[#6A58B5]">{detail.title}</p>
            <p className="mt-1.5 text-[13px] font-medium leading-[1.8] text-[#2E2E5C]/65">{detail.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function PrimaryAction({ children, disabled, onClick }: { children: React.ReactNode; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="min-h-13 w-full rounded-2xl bg-[#5B5BEF] px-5 py-3 text-[14px] font-black text-white shadow-[0_10px_22px_rgba(91,91,239,0.22)] transition hover:bg-[#4D4DD7] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-[#C9C9DD] disabled:shadow-none"
    >
      {children}
    </button>
  );
}

function guideMessage(phase: Phase, locale: TarotLocale) {
  if (locale === "ko") {
    if (phase === "shuffling") return "지금의 당신을 떠올리며 카드를 섞고 있어요.";
    if (phase === "cutting") return "카드를 세 개의 더미로 나누었어요. 직감에 따라 카드 더미 하나를 골라 주세요.";
    if (phase === "selecting") return "너무 많이 생각하지 않아도 괜찮아요. 처음 마음이 간 카드를 골라 주세요.";
    if (phase === "revealed") return "나온 카드를 지금의 당신과 겹쳐 읽어 보았어요.";
    return "오늘은 Alice가 당신을 위해 카드를 정성껏 읽어 드릴게요.";
  }
  if (locale === "en") {
    if (phase === "shuffling") return "I'm shuffling while holding your present moment in mind.";
    if (phase === "cutting") return "The cards are in three piles. Follow your instinct and choose one.";
    if (phase === "selecting") return "You do not need to overthink it. Choose the card that first catches you.";
    if (phase === "revealed") return "I've read these cards alongside what you are living through now.";
    return "Today, I'll read the cards carefully for you.";
  }
  if (locale === "id") {
    if (phase === "shuffling") return "Aku sedang mengocok kartu sambil memikirkan keadaanmu saat ini.";
    if (phase === "cutting") return "Kartu sudah dibagi menjadi tiga tumpukan. Ikuti intuisimu dan pilih satu.";
    if (phase === "selecting") return "Tidak perlu terlalu banyak berpikir. Pilih kartu yang pertama menarik perhatianmu.";
    if (phase === "revealed") return "Aku sudah membaca kartu ini bersama keadaan yang sedang kamu jalani.";
    return "Hari ini, aku akan membaca kartu dengan teliti untukmu.";
  }
  if (phase === "shuffling") return "あなたの今を思い浮かべながら、カードを混ぜているよ。";
  if (phase === "cutting") return "カードを3つの山に分けたよ。直感でひとつ選んで、デッキを切って。";
  if (phase === "selecting") return "考えすぎなくて大丈夫。最初に気になったカードを選んで。";
  if (phase === "revealed") return "出たカードを、あなたの今と重ねて読んでみたよ。";
  return "気になっていることを、ひとつ思い浮かべてみて。あなたのためにカードを読むね。";
}
