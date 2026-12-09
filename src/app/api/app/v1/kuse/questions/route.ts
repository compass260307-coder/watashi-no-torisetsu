import { guardKuseRequest, kuseJson, kuseQuestions } from "@/lib/kuse-app-api";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const denied = await guardKuseRequest(request, "questions");
  if (denied) return denied;
  return kuseJson(kuseQuestions());
}
