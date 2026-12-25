import type { NextRequest } from "next/server";
import { normalizeDiagnosisLocation } from "@/lib/diagnosis-location";
import { platformRequestCountry, platformRequestRegionCode } from "@/lib/request-country";
import { supabaseAdmin } from "@/lib/supabase-server";

// 診断したときの国と都道府県を user_diagnosis_locations に残す。IP アドレスと市区町村は残さない。
// 集計のための付随データなので、失敗しても診断の保存は止めない (呼び出し側は結果を待つだけ)。
// 再診断では新しい診断の場所に置き換える (users の診断結果も新しいものに置き換わるため)。
// 国が分からないときは何も書かないので、前の値が残る。
export async function saveDiagnosisLocation(userId: string, request: NextRequest): Promise<void> {
  try {
    const location = normalizeDiagnosisLocation(
      platformRequestCountry(request),
      platformRequestRegionCode(request),
    );
    if (!location) return;
    const { error } = await supabaseAdmin.from("user_diagnosis_locations").upsert(
      { user_id: userId, ...location, updated_at: new Date().toISOString() },
      { onConflict: "user_id" },
    );
    if (error) {
      console.error("[diagnosis] user_diagnosis_locations save failed:", error.code, error.message);
    }
  } catch (err) {
    console.error("[diagnosis] user_diagnosis_locations save threw:", err);
  }
}
