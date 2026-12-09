import { readJsonObject } from "@/lib/api-security";
import { guardKuseRequest, kuseJson, scoreKuseAnswers } from "@/lib/kuse-app-api";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const denied = await guardKuseRequest(request, "score");
  if (denied) return denied;
  const parsed = await readJsonObject(request, 8 * 1024);
  if (!parsed.ok) return kuseJson({ error: "invalid_answers" }, parsed.status);
  const result = scoreKuseAnswers(parsed.value);
  return kuseJson(result.body, result.status);
}
