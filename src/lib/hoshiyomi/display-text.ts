// Alice の返事を画面に出す前に整える (2026-12-11)。
// 返事は飾りなしの文字で表示する (Markdown を解釈しない) ので、モデルが付けた「**」がそのまま見えていた。
// 指示文でも禁止しているが、保存ずみの過去の返事にも効くよう、表示の直前でも外す。
// 日本語は表記の決まり (三点リーダーは「...」、「分かる」は漢字) にもそろえる。
export function tidyAliceReply(text: string, locale: string): string {
  let out = text.replace(/\*\*([^*\n]+)\*\*/g, "$1").replace(/\*\*/g, "");
  if (locale === "ja") {
    out = out
      .replace(/…+/g, "...")
      // 「わかる・わかり・わかっ・わから・わかろ」だけを漢字にする (「わかれ」は「別れ」の場合があるので触らない)。
      .replace(/わか(?=[るりっらろ])/g, "分か");
  }
  return out;
}
