import { questions } from "./questions";
import {
  QUESTIONS_V2_REVISION,
  questionsV2,
  questionsV2Original,
  questionsV2Revision2,
  questionsV2Revision3,
} from "./questions-v2";
import type { Question } from "./types";

// 自己診断の質問セット。
//   v1: 従来の 50 問 (src/lib/questions.ts)。インドネシア語の既定。旧画面の回答にも使用。
//   v2: 場面具体型に書き換え、出題順を混ぜた 50 問 (src/lib/questions-v2.ts)。日本語版・英語版・韓国語版。
//       韓国語は self-v2-r1/ko.json の文と版1の向き。id・出題順・ファセットは日本語版と同一。
//
// 採点は「id → ファセット / 逆転」の対応に依存し、その対応はセットごとに違う。
// そのため回答を送るときは必ずどのセットの回答かを一緒に渡し、クライアントとサーバーで
// 同じセットを使って計算する。
export type QuestionSetId = "v1" | "v2";

/**
 * 日本語版 /diagnosis で出す質問セット。
 *
 * ★ 質問を元に戻すときは、この 1 行を "v1" に変えてデプロイする。★
 *
 * 切り替えの前後で開いていた画面は、そのとき表示していたセットの id を回答と一緒に
 * 送るので、どちら向きに切り替えても採点はずれない。
 * 確認用に URL でも上書きできる: /diagnosis?qset=v1 / /diagnosis?qset=v2
 */
export const JA_DEFAULT_QUESTION_SET_ID: QuestionSetId = "v2";

/**
 * 韓国語版 /ko/diagnosis で出す質問セット (2026-11-17 に日本語版と同じ v2 へ切り替え)。
 * 元に戻すときは、この 1 行を "v1" に変えてデプロイする。確認用: /ko/diagnosis?qset=v1
 */
export const KO_DEFAULT_QUESTION_SET_ID: QuestionSetId = "v2";

/**
 * セット指定のない回答の扱い。v2 導入前のクライアント (デプロイ時点で開いていた画面) と
 * 旧英語版とインドネシア語版など、セットを送らない回答は v1 として採点する。
 */
export const LEGACY_QUESTION_SET_ID: QuestionSetId = "v1";

/** URL クエリのキー (例: /diagnosis?qset=v1)。 */
export const QUESTION_SET_QUERY_KEY = "qset";

/** 日本語版で選べるセット (画面に出す文と、今の向き)。サーバーの採点は resolveQuestionSet を通す。 */
export const JA_QUESTION_SETS: Record<QuestionSetId, Question[]> = {
  v1: questions,
  v2: questionsV2,
};

/**
 * 日本語版の画面が回答と一緒に送る「v2 の版」。韓国語版は送らない (undefined)。
 * 向きを変えた質問を、答えた人が見た文に合った向きで採点するために使う
 * (src/lib/questions-v2.ts の「向きを変えた質問の扱い」)。
 */
export const JA_QUESTION_SET_REVISION = QUESTIONS_V2_REVISION;

// 英語版は改訂4から導入。日本語の改訂だけで英語の採点方向を変えない。
export const EN_QUESTION_SET_REVISION = 4;

/**
 * サーバー側の採点用。信頼できない入力 (リクエスト body) からセットを解決する。
 * 英語版は旧画面と明示的な v1 に対応し、v2 には改訂番号を必須とする。
 *
 * 日本語版の v2 は、画面が送る版 (revision) の向きで採点する。今の版 (QUESTIONS_V2_REVISION) は
 * 今の向き、版 2・版 3 (あとの版の反映時点で開いていた画面) はその版の向き、版を送らない回答
 * (版 2 より前の画面) は最初の向き。韓国語版は版を送らず、最初の向きで採点する。
 *
 * 日本語版の v2 で知らない版が届いたときは null を返す (呼び出し側はエラーにする)。
 * 別の版の向きで採点すると、向きを変えた質問が黙って逆に採点されるため。
 */
export function resolveQuestionSet(
  value: unknown,
  locale: string,
  revision?: unknown,
): { id: QuestionSetId; questions: Question[] } | null {
  if (locale === "en") {
    if (value === "v1" || (value === undefined && revision === undefined)) {
      return { id: "v1", questions };
    }
    if (value !== "v2" || revision !== EN_QUESTION_SET_REVISION) return null;
  }
  if (
    (locale === "ja" || locale === "ko" || locale === "en") &&
    (value === "v1" || value === "v2")
  ) {
    if (value === "v2") {
      if (locale === "ko" || revision === undefined || revision === null || revision === 1) {
        return { id: value, questions: questionsV2Original };
      }
      if (revision === QUESTIONS_V2_REVISION) {
        return { id: value, questions: questionsV2 };
      }
      if (revision === 2) {
        // 版 3 (2026-12-07) の反映時点で開いていた画面。版 2 の文と向きで答えている。
        return { id: value, questions: questionsV2Revision2 };
      }
      if (revision === 3) {
        // 版 4 (2026-12-08) の反映時点で開いていた画面。版 3 の文と向きで答えている。
        return { id: value, questions: questionsV2Revision3 };
      }
      return null;
    }
    return { id: value, questions: JA_QUESTION_SETS[value] };
  }
  return { id: LEGACY_QUESTION_SET_ID, questions };
}
