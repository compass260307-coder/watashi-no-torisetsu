import messages from "../catalog/en.json" with { type: "json" };
import type { DiagnosisCopy, DiagnosisLocaleSettings } from "@/i18n/diagnosis";
import texts from "../catalog/self-v1/en.json" with { type: "json" };
import { localizeQuestionsV1 } from "../../lib/questions-v1";
import currentTexts from "../catalog/self-v2/en.json" with { type: "json" };
import { localizeQuestionsV2 } from "../../lib/questions-v2";
import { EN_QUESTION_SET_REVISION } from "../../lib/question-sets";

const EN_QUESTION_SETS = {
  v1: localizeQuestionsV1(texts),
  v2: localizeQuestionsV2(currentTexts, EN_QUESTION_SET_REVISION),
};
const EN_COPY: DiagnosisCopy = {
  heroTitle: messages.diagnosisHeroTitle,
  heroSubtitle: messages.diagnosisHeroSubtitle,
  heroImageAlt: messages.diagnosisHeroImageAlt,
  nicknameLabel: messages.diagnosisNicknameLabel,
  nicknameHelper: "This name will appear on your results page.",
  genderLabel: messages.diagnosisGenderLabel,
  genderOptions: [
    {
      value: "male", label: "Man"
    },
    {
      value: "female", label: "Woman"
    },
    {
      value: "other", label: "Other / prefer not to say"
    },
  ],
  nicknameEmptyError: messages.diagnosisNicknameEmptyError,
  nicknameTooLongError: (max) => `Please use ${max} characters or fewer.`,
  nicknameRequired: messages.diagnosisNicknameRequired,
  nextButton: messages.diagnosisNextButton,
  resultButton: messages.diagnosisResultButton,
  submittingButton: messages.diagnosisSubmittingButton,
  submitError: messages.diagnosisSubmitError,
  previousPage: messages.diagnosisPreviousPage,
  progressAriaLabel: (current, total) => `Question ${current} of ${total}`,
  questionAriaLabel: (number) => `Question ${number}`,
  likertLeft: messages.diagnosisLikertLeft,
  likertRight: messages.diagnosisLikertRight,
  likertOptions: {
    7: "Strongly agree",
    6: "Agree",
    5: "Somewhat agree",
    4: "Neither agree nor disagree",
    3: "Somewhat disagree",
    2: "Disagree",
    1: "Strongly disagree",
  },
  resume: {
    title: "🔖 Pick up where you left off?",
    lead: "You have saved answers",
    unit: "questions",
    countSuffix: ").",
    tail: "You can continue with your saved answers.",
    continueButton: "Continue",
    freshButton: "Start over",
  },
  rediagnose: {
    title: "🔄 Take the test again",
    lead: "Your previous result and saved manual will ",
    emphasis: "remain available",
    emphasisSuffix: ".",
    tail: "Ready to discover something new about yourself? 🐧",
    confirmButton: "Start a new test",
    cancelButton: "Cancel and return home",
  },
  inAppBrowser: {
    title: "For the best experience, use Safari or Chrome",
    description: "Browsers built into social apps may have trouble saving your results.",
    copyButton: "Copy link",
    copiedButton: "Copied ✓",
    copyFallback: "If you can’t copy the link, press and hold the address below.",
    continueButton: "Continue here",
  },
  analyzing: {
    messages: [
      "Reading your answers...",
      "Analyzing your Big Five traits...",
      "Looking at openness, conscientiousness, and extraversion...",
      "Exploring agreeableness and emotional sensitivity...",
      "Finding the type that fits you best...",
      "Comparing your answers with all 32 personality types...",
      "Identifying your strengths...",
      "Preparing your Alice Personalities result...",
      "Adding the finishing touches...",
      "Your result is almost ready...",
    ],
    steps: ["Read answers", "Analyze traits", "Identify type", "Create your manual"],
  },
};
export const EN_DIAGNOSIS_SETTINGS: DiagnosisLocaleSettings = {
  locale: "en",
  questions: EN_QUESTION_SETS.v2,
  questionSet: {
    id: "v2",
    sets: EN_QUESTION_SETS,
    revision: EN_QUESTION_SET_REVISION,
  },
  persistProgress: false,
  progressStorageKey: "torisetsu_answers_v2_en",
  nicknameStorageKey: "torisetsu_nickname_v2_en",
  genderStorageKey: "torisetsu_gender_v1_en",
  resultStorageKey: "torisetsu_result_en",
  startedStorageKey: "torisetsu_diag_started_en",
  homePath: "/en",
  resultPath: "/en/result",
  copy: EN_COPY,
};
