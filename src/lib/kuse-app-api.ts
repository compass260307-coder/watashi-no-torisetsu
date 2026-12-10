import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";

import { consumeRateLimit, type JsonObject } from "./api-security";
import { calculateFacetScores, calculateScores } from "./diagnosis";
import {
  JA_DEFAULT_QUESTION_SET_ID,
  JA_QUESTION_SET_REVISION,
  resolveQuestionSet,
} from "./question-sets";
import { FACET_TO_DIMENSION, type AnswerValue } from "./types";

const resolvedQuestionSet = resolveQuestionSet(
  JA_DEFAULT_QUESTION_SET_ID,
  "ja",
  JA_QUESTION_SET_REVISION,
);
if (!resolvedQuestionSet) {
  throw new Error("kuse-app-api: the current question set revision is not scorable");
}
const { id: set, questions } = resolvedQuestionSet;
const revision = String(JA_QUESTION_SET_REVISION);

export function kuseJson(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export function checkKuseAuth(header: string | null, secret: string | undefined) {
  if (!secret || secret.length < 32) return "not_configured";
  const expected = createHash("sha256").update(`Bearer ${secret}`).digest();
  const actual = createHash("sha256").update(header ?? "").digest();
  return timingSafeEqual(actual, expected) ? null : "unauthorized";
}

export async function guardKuseRequest(request: Request, route: "questions" | "score" | "link") {
  const error = checkKuseAuth(request.headers.get("authorization"), process.env.KUSE_SITE_SECRET);
  if (error) return kuseJson({ error }, error === "not_configured" ? 503 : 401);

  // ローカルでは DB の設定がなくても質問取得と採点を使えるようにする。
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const { allowed } = await consumeRateLimit(request, {
      scope: `kuse-${route}-ip`,
      limit: 120,
      windowSeconds: 600,
    });
    if (!allowed) return kuseJson({ error: "rate_limited" }, 429);
  }
  return null;
}

export function kuseQuestions() {
  return { set, revision, scale: 7, questions: questions.map(({ id, text }) => ({ id, text })) };
}

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validAnswers(value: unknown): value is Record<number, AnswerValue> {
  if (!isObject(value) || Object.keys(value).length !== questions.length) return false;
  return questions.every(({ id }) => {
    const answer = value[id];
    return Object.hasOwn(value, id) && typeof answer === "number" &&
      Number.isInteger(answer) && answer >= 1 && answer <= 7;
  });
}

export function scoreKuseAnswers(body: JsonObject) {
  if (body.set !== set || body.revision !== revision) {
    return { status: 409, body: { error: "question_set_changed" } };
  }
  if (!validAnswers(body.answers)) return { status: 400, body: { error: "invalid_answers" } };
  return {
    status: 200,
    body: {
      factors: calculateScores(body.answers, questions),
      facets: calculateFacetScores(body.answers, questions),
    },
  };
}

function pickScores(value: unknown, keys: string[]) {
  if (!isObject(value)) throw new Error("Invalid stored scores");
  const picked: Record<string, number> = {};
  for (const key of keys) {
    const score = value[key];
    if (typeof score !== "number" || !Number.isFinite(score) || score < 0 || score > 10) {
      throw new Error("Invalid stored score");
    }
    picked[key] = score;
  }
  return picked;
}

export function kuseLinkedDiagnosis(row: { scores: unknown; diagnosis_completed_at: string }) {
  if (!isObject(row.scores)) throw new Error("Invalid stored scores");
  const { facetScores } = row.scores;
  return {
    found: true,
    factors: pickScores(row.scores, ["E", "A", "C", "N", "O"]),
    facets: facetScores == null ? null : pickScores(facetScores, Object.keys(FACET_TO_DIMENSION)),
    completedAt: new Date(row.diagnosis_completed_at).toISOString(),
  };
}
