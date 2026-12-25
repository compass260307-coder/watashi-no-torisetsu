// 診断したときの接続元の国と都道府県。DB に残す形にそろえる。
// 都道府県は日本からの診断だけ残す (ほかの国の地域は使わないので持たない)。

export type DiagnosisLocation = {
  /** ISO 3166-1 の2文字。 */
  country: string;
  /** JIS の都道府県コード "01"〜"47"。日本以外と、分からないときは null。 */
  prefecture: string | null;
};

// 国ではない値。XX は不明、T1 は Tor (Cloudflare)。
const notCountries = new Set(["XX", "T1"]);

export function normalizeDiagnosisLocation(
  rawCountry: string | null | undefined,
  rawRegion: string | null | undefined,
): DiagnosisLocation | null {
  const country = rawCountry?.trim().toUpperCase() ?? "";
  if (!/^[A-Z]{2}$/.test(country) || notCountries.has(country)) return null;
  const region = country === "JP" ? rawRegion?.trim() ?? "" : "";
  const code = /^\d{1,2}$/.test(region) ? Number(region) : 0;
  return {
    country,
    prefecture: code >= 1 && code <= 47 ? String(code).padStart(2, "0") : null,
  };
}
