import { readJsonObject } from "@/lib/api-security";
import { guardKuseRequest, kuseJson, kuseLinkedDiagnosis } from "@/lib/kuse-app-api";
import { normalizeLoginEmail } from "@/lib/login-code";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const denied = await guardKuseRequest(request, "link");
  if (denied) return denied;
  const parsed = await readJsonObject(request, 8 * 1024);
  if (!parsed.ok) return kuseJson({ error: "invalid_email" }, parsed.status);
  const email = normalizeLoginEmail(parsed.value.email);
  if (!email) return kuseJson({ error: "invalid_email" }, 400);

  try {
    const { supabaseAdmin } = await import("@/lib/supabase-server");
    const { data, error } = await supabaseAdmin
      .from("users")
      .select("scores, diagnosis_completed_at")
      .eq("email", email)
      .eq("acquisition_locale", "ja")
      .not("diagnosis_completed_at", "is", null)
      .order("diagnosis_completed_at", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return kuseJson(data ? kuseLinkedDiagnosis(data) : { found: false });
  } catch {
    console.error("[kuse/link] diagnosis lookup failed");
    return kuseJson({ error: "lookup_failed" }, 502);
  }
}
