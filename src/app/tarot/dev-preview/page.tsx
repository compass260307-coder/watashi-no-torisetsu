import { isTarotTheme } from "@/components/tarot/tarot-themes";
import { notFound } from "next/navigation";
import TarotLanding from "@/components/tarot/TarotLanding";
import TarotDrawExperience from "@/components/tarot/TarotDrawExperience";
import { isTarotMode } from "@/components/tarot/tarot-data";
import { tarotTypeNoteJa } from "@/components/tarot/tarot-type-note";

// 実データや決済履歴を変更せず、購入後の下部ナビを確認するローカル専用ページ。
export default async function TarotPaidPreviewPage({
  searchParams,
}: {
  searchParams?: Promise<{ mode?: string | string[]; theme?: string | string[]; upgraded?: string | string[]; n?: string | string[]; c?: string | string[]; e?: string | string[] }>;
}) {
  if (process.env.NODE_ENV !== "development") notFound();
  const query = (await searchParams) ?? {};
  const mode = typeof query.mode === "string" ? query.mode : "";

  return isTarotMode(mode) ? (
    <TarotDrawExperience
      mode={mode}
      theme={mode === "three" && isTarotTheme(query.theme) ? query.theme : undefined}
      previewMode
      // タイプの一言の見た目。?n= ?c= ?e= (0〜10) で、恋愛・仕事・友達で見る軸を変える。
      typeNote={tarotTypeNoteJa(
        { O: 6, A: 7, C: typeof query.c === "string" ? Number(query.c) : 7, E: typeof query.e === "string" ? Number(query.e) : 7, N: typeof query.n === "string" ? Number(query.n) : 7 },
        mode === "three" && isTarotTheme(query.theme) ? query.theme : undefined,
      )}
      // 完全版を買っていて、結果アップグレードはまだの人の見た目 (占い結果のあとに Alice の誘いが出る)。
      // ?upgraded=1 で、アップグレード済みの人の見た目 (誘いなし)。
      upgradeOffer={query.upgraded === "1" ? undefined : { ownerToken: "preview", preview: true }}
    />
  ) : (
    <TarotLanding previewMode />
  );
}
