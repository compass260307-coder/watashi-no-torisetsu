import messages from "../catalog/id.json" with { type: "json" };
import type { DiagnosisCopy, DiagnosisLocaleSettings } from "@/i18n/diagnosis";
import texts from "../catalog/self-v1/id.json" with { type: "json" };
import { localizeQuestionsV1 } from "../../lib/questions-v1";

export const ID_QUESTIONS = localizeQuestionsV1(texts);

export const ID_DIAGNOSIS_COPY: DiagnosisCopy = {
  heroTitle: messages.diagnosisHeroTitle,
  heroSubtitle: messages.diagnosisHeroSubtitle,
  heroImageAlt: messages.diagnosisHeroImageAlt,
  nicknameLabel: messages.diagnosisNicknameLabel,
  nicknameHelper: "Nama ini akan ditampilkan di halaman hasil.",
  genderLabel: messages.diagnosisGenderLabel,
  genderOptions: [
    { value: "male", label: "Laki-laki" },
    { value: "female", label: "Perempuan" },
    { value: "other", label: "Lainnya / tidak ingin menyebutkan" },
  ],
  nicknameEmptyError: messages.diagnosisNicknameEmptyError,
  nicknameTooLongError: (max) => `Gunakan maksimal ${max} karakter.`,
  nicknameRequired: messages.diagnosisNicknameRequired,
  nextButton: messages.diagnosisNextButton,
  resultButton: messages.diagnosisResultButton,
  submittingButton: messages.diagnosisSubmittingButton,
  submitError: messages.diagnosisSubmitError,
  previousPage: messages.diagnosisPreviousPage,
  progressAriaLabel: (current, total) => `Pertanyaan ${current} dari ${total}`,
  questionAriaLabel: (number) => `Pertanyaan ${number}`,
  likertLeft: messages.diagnosisLikertLeft,
  likertRight: messages.diagnosisLikertRight,
  likertOptions: {
    7: "Sangat setuju",
    6: "Setuju",
    5: "Agak setuju",
    4: "Netral",
    3: "Agak tidak setuju",
    2: "Tidak setuju",
    1: "Sangat tidak setuju",
  },
  resume: {
    title: "🔖 Lanjutkan dari sebelumnya?",
    lead: "Jawaban tersimpan (",
    unit: "pertanyaan",
    countSuffix: ").",
    tail: "Anda dapat melanjutkan sesi sebelumnya.",
    continueButton: "Lanjutkan",
    freshButton: "Mulai ulang",
  },
  rediagnose: {
    title: "🔄 Ikuti tes lagi",
    lead: "Hasil dan manual Anda sebelumnya akan ",
    emphasis: "tetap tersimpan",
    emphasisSuffix: ".",
    tail: "Siap menemukan sisi baru diri Anda? 🐧",
    confirmButton: "Mulai tes baru",
    cancelButton: "Batal dan kembali ke beranda",
  },
  inAppBrowser: {
    title: "Gunakan Safari atau Chrome untuk pengalaman terbaik",
    description: "Browser di dalam aplikasi media sosial mungkin tidak menyimpan hasil dengan benar.",
    copyButton: "Salin tautan",
    copiedButton: "Tersalin ✓",
    copyFallback: "Jika gagal, tekan dan tahan URL di bawah ini:",
    continueButton: "Lanjutkan di sini",
  },
  analyzing: {
    messages: [
      "Membaca jawaban Anda...",
      "Menganalisis ciri Big Five Anda...",
      "Melihat keterbukaan, ketelitian, dan ekstraversi...",
      "Mendalami keramahan dan kepekaan emosi...",
      "Mencari tipe yang paling sesuai...",
      "Menyaring 32 tipe kepribadian...",
      "Menemukan kekuatan khas Anda...",
      "Menyiapkan hasil Alice Test...",
      "Memberikan sentuhan akhir...",
      "Hasil Anda hampir siap...",
    ],
    steps: ["Membaca jawaban", "Menganalisis ciri", "Menentukan tipe", "Membuat manual Anda"],
  },
};

export const ID_DIAGNOSIS_SETTINGS: DiagnosisLocaleSettings = {
  locale: "id",
  questions: ID_QUESTIONS,
  persistProgress: true,
  progressStorageKey: "torisetsu_answers_v2_id",
  nicknameStorageKey: "torisetsu_nickname_v2_id",
  genderStorageKey: "torisetsu_gender_v1_id",
  resultStorageKey: "torisetsu_result_id",
  startedStorageKey: "torisetsu_diag_started_id",
  homePath: "/id",
  resultPath: "/id/result",
  copy: ID_DIAGNOSIS_COPY,
};
