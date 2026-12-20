import ja from "./catalog/friend-v2/ja.json" with { type: "json" };
import ko from "./catalog/friend-v2/ko.json" with { type: "json" };
import en from "./catalog/friend-v2/en.json" with { type: "json" };
import id from "./catalog/friend-v2/id.json" with { type: "json" };
import type { AppResultLocale } from "@/i18n/result";
import type { AnswerValue } from "@/lib/types";
import type { FriendQuestionV2 } from "@/lib/friend-questions-v2";

// 日本語の友達診断の1ページ目の上に出す「3つの手順」（2026-12-08 本人の指示。自己診断の手順の表と同じ部品）。
// 自己診断の heroSteps と同じ形（スマホは titleSp を1行で、PC は title と body）。絵は自己診断の手順の絵をそのまま使う
// （1: チェックリスト、2: 結果のグラフと本、3: ふきだし）。
// 2つ目は、答えた結果が本人に届くことを先に伝える（文は 2026-12-08 本人の指定）。
export function friendHeroStepsJa(name: string) {
  return [
    {
      label: "ステップ1",
      title: `30問で${name}さんを診断`,
      titleSp: `30問で${name}さんを診断`,
      body: `${name}さんを思い浮かべて、直感で答えてください。`,
    },
    {
      label: "ステップ2",
      title: `${name}さんに結果が届く`,
      titleSp: `${name}さんに結果が届く`,
      body: `あなたから見た${name}さんのキャラと性格が、${name}さんに届きます。`,
    },
    {
      // 答えたあとに自分も診断する流れを先に見せる（2026-12-08 本人の指定）。
      label: "ステップ3",
      title: "次はあなたの性格を診断",
      titleSp: "次はあなたの性格を診断",
      body: "答え終わったら、あなたの性格タイプも無料で診断できます。",
    },
  ];
}

export const FRIEND_COPY = {
  ja: {
    loading: "読み込み中...",
    friend: "友達",
    testTitle: "友達診断テスト",
    heroSubtitle: "OCEAN（Big Five）性格特性モデル",
    heroAlt: "友達診断テスト",
    nicknamePrompt: "ニックネームを教えて",
    questionAria: (id: number) => `質問 ${id}`,
    finishQuestions: "さいごへ →",
    next: "次へ",
    back: "戻る",
    nicknameRequired: "ニックネームを入力してね",
    invalidTitle: "この招待リンクは無効です",
    invalidDescription:
      "リンクが正しくコピーされていないか、招待した人のデータが見つかりませんでした。送ってくれた友達に、もう一度リンクを送ってもらってください。",
    invalidCta: "自分の診断をやってみる",
    submitErrorTitle: "送信に失敗しました",
    submitErrorBody: "時間をおいて、もう一度送信してください。",
    retry: "もう一度送信する",
    messageTitle: "最後に、本人へひとこと（任意）",
    messageAria: "本人へのひとことメッセージ (任意)",
    messagePlaceholder: "伝えたいことがあれば自由にどうぞ",
    submitting: "送信中...",
    seeResult: "結果を見る →",
    scaleLeft: "強くそう思う",
    scaleRight: "強くそう思わない",
    scaleOptions: {
      7: "強くそう思う",
      6: "そう思う",
      5: "ややそう思う",
      4: "どちらでもない",
      3: "あまりそう思わない",
      2: "そう思わない",
      1: "強くそう思わない",
    } satisfies Record<AnswerValue, string>,
  },
  ko: {
    loading: "불러오는 중...",
    friend: "친구",
    testTitle: "친구 진단 테스트",
    heroSubtitle: "OCEAN(Big Five) 성격 특성 모델",
    heroAlt: "친구 진단 테스트",
    nicknamePrompt: "닉네임을 알려 주세요",
    questionAria: (id: number) => `질문 ${id}`,
    finishQuestions: "마지막으로 →",
    next: "다음",
    back: "이전",
    nicknameRequired: "닉네임을 입력해 주세요",
    invalidTitle: "유효하지 않은 초대 링크예요",
    invalidDescription:
      "링크가 올바르게 복사되지 않았거나 초대한 사람의 데이터를 찾을 수 없어요. 링크를 보내 준 친구에게 다시 한번 보내 달라고 부탁해 주세요.",
    invalidCta: "내 성격도 진단해 보기",
    submitErrorTitle: "답변을 보내지 못했어요",
    submitErrorBody: "잠시 후 다시 시도해 주세요.",
    retry: "다시 보내기",
    messageTitle: "마지막으로, 친구에게 한마디 (선택)",
    messageAria: "친구에게 보내는 한마디 (선택)",
    messagePlaceholder: "전하고 싶은 말이 있다면 자유롭게 적어 주세요",
    submitting: "보내는 중...",
    seeResult: "결과 보기 →",
    scaleLeft: "매우 그렇다",
    scaleRight: "전혀 그렇지 않다",
    scaleOptions: {
      7: "매우 그렇다",
      6: "그렇다",
      5: "약간 그렇다",
      4: "보통이다",
      3: "별로 그렇지 않다",
      2: "그렇지 않다",
      1: "전혀 그렇지 않다",
    } satisfies Record<AnswerValue, string>,
  },
  en: {
    loading: "Loading...",
    friend: "your friend",
    testTitle: "Describe a friend",
    heroSubtitle: "The Big Five personality traits",
    heroAlt: "Describe a friend",
    nicknamePrompt: "What should we call you?",
    questionAria: (id: number) => `Question ${id}`,
    finishQuestions: "One last thing →",
    next: "Next",
    back: "Back",
    nicknameRequired: "Enter your nickname to continue",
    invalidTitle: "This invitation is no longer available",
    invalidDescription:
      "The link may be incomplete, or we couldn’t find the person who invited you. Ask your friend for a new link.",
    invalidCta: "Take my personality test",
    submitErrorTitle: "Your answers weren’t sent",
    submitErrorBody: "Please wait a moment and try again.",
    retry: "Try again",
    messageTitle: "Leave a note for your friend (optional)",
    messageAria: "Optional note for your friend",
    messagePlaceholder: "What would you like your friend to know?",
    submitting: "Sending...",
    seeResult: "See the result →",
    scaleLeft: "Strongly agree",
    scaleRight: "Strongly disagree",
    scaleOptions: {
      7: "Strongly agree",
      6: "Agree",
      5: "Somewhat agree",
      4: "Neither agree nor disagree",
      3: "Somewhat disagree",
      2: "Disagree",
      1: "Strongly disagree",
    } satisfies Record<AnswerValue, string>,
  },
  id: {
    loading: "Memuat...",
    friend: "teman Anda",
    testTitle: "Tes kepribadian teman",
    heroSubtitle: "Model kepribadian OCEAN (Big Five)",
    heroAlt: "Tes kepribadian teman",
    nicknamePrompt: "Siapa nama panggilan Anda?",
    questionAria: (id: number) => `Pertanyaan ${id}`,
    finishQuestions: "Satu hal terakhir →",
    next: "Berikutnya",
    back: "Kembali",
    nicknameRequired: "Masukkan nama panggilan untuk melanjutkan",
    invalidTitle: "Undangan ini sudah tidak tersedia",
    invalidDescription: "Tautan mungkin tidak lengkap atau orang yang mengundang Anda tidak ditemukan. Mintalah teman Anda mengirim tautan undangan baru.",
    invalidCta: "Ikuti tes kepribadian saya",
    submitErrorTitle: "Jawaban belum terkirim",
    submitErrorBody: "Tunggu sebentar lalu coba lagi.",
    retry: "Coba lagi",
    messageTitle: "Terakhir, tinggalkan pesan (opsional)",
    messageAria: "Pesan opsional untuk teman Anda",
    messagePlaceholder: "Tuliskan hal yang ingin Anda sampaikan",
    submitting: "Mengirim...",
    seeResult: "Lihat hasil →",
    scaleLeft: "Sangat setuju",
    scaleRight: "Sangat tidak setuju",
    scaleOptions: {
      7: "Sangat setuju",
      6: "Setuju",
      5: "Agak setuju",
      4: "Netral",
      3: "Agak tidak setuju",
      2: "Tidak setuju",
      1: "Sangat tidak setuju",
    } satisfies Record<AnswerValue, string>,
  },
} as const;

const friendTexts = { ja, ko, en, id } satisfies Record<AppResultLocale, typeof ja>;

export function friendQuestionText(
  locale: AppResultLocale,
  question: FriendQuestionV2,
  inviteeName: string,
): string {
  const template = friendTexts[locale][`q${question.id}` as keyof typeof ja] ?? question.text;
  if (locale === "ko" && inviteeName === FRIEND_COPY.ko.friend) {
    return template
      .replaceAll("{name}님은", "초대한 친구는")
      .replaceAll("{name}님과", "초대한 친구와")
      .replaceAll("{name}", "초대한 친구");
  }
  return template.replaceAll("{name}", (_, offset) => {
    if (locale === "en" && offset === 0 && inviteeName === FRIEND_COPY.en.friend) {
      return inviteeName[0].toUpperCase() + inviteeName.slice(1);
    }
    return inviteeName;
  });
}
