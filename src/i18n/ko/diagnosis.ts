import messages from "../catalog/ko.json" with { type: "json" };
import type { DiagnosisCopy, DiagnosisLocaleSettings } from "@/i18n/diagnosis";
import {
  KO_DEFAULT_QUESTION_SET_ID,
  type QuestionSetId,
} from "@/lib/question-sets";
import { localizeQuestionsV2 } from "@/lib/questions-v2";
import texts from "../catalog/self-v1/ko.json" with { type: "json" };
import { localizeQuestionsV1 } from "../../lib/questions-v1";
import originalTexts from "../catalog/self-v2-r1/ko.json" with { type: "json" };
import type { Question } from "@/lib/types";

const KO_QUESTIONS = localizeQuestionsV1(texts);
// 韓国語版は導入時の質問文・逆転項目を維持する。
const KO_QUESTIONS_V2 = localizeQuestionsV2(originalTexts, 1);
const KO_QUESTION_SETS: Record<QuestionSetId, Question[]> = {
  v1: KO_QUESTIONS,
  v2: KO_QUESTIONS_V2,
};
const KO_COPY: DiagnosisCopy = {
  heroTitle: messages.diagnosisHeroTitle,
  heroSubtitle: messages.diagnosisHeroSubtitle,
  heroImageAlt: messages.diagnosisHeroImageAlt,
  nicknameLabel: messages.diagnosisNicknameLabel,
  nicknameHelper: "결과 페이지에 표시되는 이름이에요.",
  genderLabel: messages.diagnosisGenderLabel,
  genderOptions: [
    {
      value: "male", label: "남성"
    },
    {
      value: "female", label: "여성"
    },
    {
      value: "other", label: "기타"
    },
  ],
  nicknameEmptyError: messages.diagnosisNicknameEmptyError,
  nicknameTooLongError: (max) => `${max}자 이내로 입력해 주세요`,
  nicknameRequired: messages.diagnosisNicknameRequired,
  nextButton: messages.diagnosisNextButton,
  resultButton: messages.diagnosisResultButton,
  submittingButton: messages.diagnosisSubmittingButton,
  submitError: messages.diagnosisSubmitError,
  previousPage: messages.diagnosisPreviousPage,
  progressAriaLabel: (current, total) => `질문 ${current} / ${total}`,
  questionAriaLabel: (number) => `질문 ${number}`,
  likertLeft: messages.diagnosisLikertLeft,
  likertRight: messages.diagnosisLikertRight,
  likertOptions: {
    7: "매우 그렇다",
    6: "그렇다",
    5: "조금 그렇다",
    4: "어느 쪽도 아니다",
    3: "별로 그렇지 않다",
    2: "그렇지 않다",
    1: "전혀 그렇지 않다",
  },
  resume: {
    title: "🔖 이전 진단을 이어서 할까요?",
    lead: "이전에 답한 내용이 남아 있어요",
    unit: "문항",
    countSuffix: ").",
    tail: "이어서 진행할 수 있어요.",
    continueButton: "이어서 하기",
    freshButton: "처음부터 다시 하기",
  },
  rediagnose: {
    title: "🔄 다시 진단하기",
    lead: "이전 진단 결과와 사용설명서는 ",
    emphasis: "모두 그대로 남아 있어요",
    emphasisSuffix: ".",
    tail: "새로운 나를 발견해 볼까요? 🐧",
    confirmButton: "새로 진단하기",
    cancelButton: "취소하고 홈으로 돌아가기",
  },
  inAppBrowser: {
    title: "Safari 또는 Chrome 사용을 권장해요",
    description: "카카오톡이나 Instagram 같은 SNS 앱 안에서 진단하면 결과가 저장되지 않거나 오류가 발생할 수 있어요.",
    copyButton: "링크 복사",
    copiedButton: "복사했어요 ✓",
    copyFallback: "복사가 안 되면 아래 URL을 길게 눌러 복사해 주세요:",
    continueButton: "그대로 계속하기",
  },
  // 解析待ち画面は日本語版 (src/i18n/ja/diagnosis.ts) と同じ構成。文だけ韓国語。
  analyzing: {
    messages: [
      "답변을 불러오고 있어요...",
      "Big Five 심리학으로 분석하고 있어요...",
      "개방성·성실성·외향성을 확인하고 있어요...",
      "우호성·정서적 민감성을 분석하고 있어요...",
      "나를 나타내는 유형을 찾고 있어요...",
      "32가지 유형 중에서 좁혀 가고 있어요...",
      "친구가 보는 내 성격을 예측하고 있어요...",
      "진단 결과를 정리하고 있어요...",
      "곧 확인할 수 있어요...",
    ],
    messageDurationsMs: [1400, 3000, 1400, 3000, 1400, 3000, 3000, 2000],
    minLoadingMs: 22500,
    slidesLabel: "친구 진단이란?",
    slides: [
      {
        visual: {
          kind: "voices",
          selfLabel: "나",
          selfFace: "/characters/face/penguin_N.webp",
          voices: [
            { face: "/characters/face/seal_R.webp", color: "#5BC6DB", text: "믿음직해!" },
            { face: "/characters/face/fox_N.webp", color: "#E8B84A", text: "애교쟁이?" },
            { face: "/characters/face/rabbit_N.webp", color: "#8FCE70", text: "분위기 메이커!" },
          ],
        },
        tint: "#EAF6F9",
        text: "친구가 나를 진단해 줘요!",
        highlight: "친구",
      },
      {
        // 日本語版は「LINEで」。韓国では招待の主な手段がカカオトークなので置き換える。
        visual: {
          kind: "send",
          selfLabel: "나",
          selfFace: "/characters/face/penguin_N.webp",
          friendLabel: "친구",
          friendFace: "/characters/face/seal_R.webp",
          linkLabel: "링크",
        },
        tint: "#EEF7E9",
        text: "카카오톡으로 링크만 보내면 OK!",
        highlight: "링크만 보내면",
      },
      {
        visual: {
          kind: "answer",
          friendLabel: "친구",
          friendFace: "/characters/face/seal_R.webp",
          countLabel: "30문항",
          badge: "답변 완료!",
        },
        tint: "#FFF5DC",
        text: "친구가 30문항에 답하면 완성!",
        highlight: "30문항에 답하면",
      },
      {
        visual: {
          kind: "gap",
          badge: "차이 발견!",
          selfLabel: "나",
          friendLabel: "친구",
          rowLabels: ["외향성", "우호성", "개방성"],
        },
        tint: "#F1ECFA",
        text: "친구 진단으로 의외의 모습을 발견!",
        highlight: "친구 진단",
      },
    ],
    steps: [
      "답변 데이터 분석",
      "Big Five 이론으로 해석",
      "친구가 보는 성격 예측",
      "진단 결과 생성",
    ],
  },
};
export const KO_DIAGNOSIS_SETTINGS: DiagnosisLocaleSettings = {
  locale: "ko",
  // 出す質問は src/lib/question-sets.ts の KO_DEFAULT_QUESTION_SET_ID で決まる。
  questions: KO_QUESTION_SETS[KO_DEFAULT_QUESTION_SET_ID],
  questionSet: { id: KO_DEFAULT_QUESTION_SET_ID, sets: KO_QUESTION_SETS },
  // 日本語版と同じく途中回答は端末に保存しない (再訪時は最初から)。
  persistProgress: false,
  progressStorageKey: "torisetsu_answers_v2_ko",
  nicknameStorageKey: "torisetsu_nickname_v2_ko",
  genderStorageKey: "torisetsu_gender_v1_ko",
  resultStorageKey: "torisetsu_result_ko",
  startedStorageKey: "torisetsu_diag_started_ko",
  homePath: "/ko",
  resultPath: "/ko/result",
  copy: KO_COPY,
};
