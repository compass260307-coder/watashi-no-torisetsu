// 文字列をクリップボードへコピーする。成功したら true。
//
// LINE・Instagram などのアプリ内ブラウザでは Clipboard API が使えないことがあるため、
// 失敗したら見えないテキスト欄を作って execCommand("copy") でもう一度試す。
// それでも失敗したら false を返す (呼び出し側で QR や他の共有手段へ案内する)。
export async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    // フォールバックへ進む
  }
  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  try {
    textarea.select();
    // iOS の WebView は select() だけでは範囲が選ばれないことがある。
    textarea.setSelectionRange(0, value.length);
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    textarea.remove();
  }
}
