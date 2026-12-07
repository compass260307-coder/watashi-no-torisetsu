// 日本語トップのヒーローのボタン文言の出し分け（A/B。2026-12-07 準備、本番反映の時刻から開始）。
//
// 背景: 日本語トップを見たセッションのうち診断を始めるのは約71%。診断を始めた人のほとんどは
//   ヒーローのボタンから入っている。本人の案で、ボタンの文言を短くして押しやすくなるかを試す。
//
// - a（従来）: 「無料で診断をはじめる →」。スマホで「→」だけが2行目に落ちていたので、両群とも
//   ボタンの左右の余白を詰めて1行に収める（文言だけの比較にするため）。
// - b（新）: 「テストを受ける →」。
//
// 対象: 日本語トップ（/）のヒーローのボタンだけ。韓国語・英語・インドネシア語は対象外。
// 群: トップは全員に同じ静的HTMLを配るので、両方の文言をHTMLに入れておき、表示の直前に
//   インラインスクリプトで端末ごとに半々で決めて <html data-top-cta="a|b"> に書く。CSS で片方だけ見せる。
//   決めた群は localStorage に版と一緒に保存し、同じ端末ではいつも同じ文言にする。
//   localStorage が使えない端末は属性を付けず a を見せ、計測の群も付けない。
// 計測: 新しいイベント名は足さない。top_viewed / top_cta_clicked の metadata に
//   cta_test（この版）と cta_group（a|b）を付ける。diagnosis_started とは session_id でつなぐ。
//   判定は、群ごとに「トップを見たセッションのうち診断を始めた割合」を丸1日単位で3日以上比べ、
//   診断を最後まで終えた割合が下がっていないかも見る。
// 止め方: 環境変数 NEXT_PUBLIC_TOP_CTA_TEST=off を設定して再ビルド・再デプロイすると、全員 a（スクリプトを出さない）。
// 確認用: URL に ?top_cta=a または ?top_cta=b を付けると、その群に固定する（保存もする）。
export const TOP_CTA_TEST_VERSION = "ja_top_cta_label_v1_20261207";
export const TOP_CTA_TEST_STORAGE_KEY = "torisetsu_top_cta_test";
export const TOP_CTA_TEST_ATTRIBUTE = "data-top-cta";

export type TopCtaGroup = "a" | "b";

export function isTopCtaTestEnabled(): boolean {
  return process.env.NEXT_PUBLIC_TOP_CTA_TEST !== "off";
}

// 群を決めて <html> に書く。インラインスクリプトとクライアントの両方で同じ処理を使うため、
// 外の変数を使わない自己完結の関数にしている（toString でスクリプトに埋め込む）。
export function assignTopCtaGroup(version: string, storageKey: string, attribute: string): string | null {
  try {
    let group: string | null = null;
    const forced = new URLSearchParams(window.location.search).get("top_cta");
    if (forced === "a" || forced === "b") {
      group = forced;
    } else {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.v === version && (parsed.g === "a" || parsed.g === "b")) group = parsed.g;
      }
    }
    if (!group) group = Math.random() < 0.5 ? "a" : "b";
    window.localStorage.setItem(storageKey, JSON.stringify({ v: version, g: group }));
    document.documentElement.setAttribute(attribute, group);
    return group;
  } catch {
    return null;
  }
}

export const TOP_CTA_TEST_INIT_SCRIPT = `(${assignTopCtaGroup.toString()})(${JSON.stringify(
  TOP_CTA_TEST_VERSION,
)},${JSON.stringify(TOP_CTA_TEST_STORAGE_KEY)},${JSON.stringify(TOP_CTA_TEST_ATTRIBUTE)});`;

// クライアントで今の群を読む。トップへ画面内遷移で来たとき（インラインスクリプトが走らない）は、ここで決める。
export function currentTopCtaGroup(): TopCtaGroup | null {
  if (!isTopCtaTestEnabled()) return null;
  const existing = document.documentElement.getAttribute(TOP_CTA_TEST_ATTRIBUTE);
  if (existing === "a" || existing === "b") return existing;
  const assigned = assignTopCtaGroup(TOP_CTA_TEST_VERSION, TOP_CTA_TEST_STORAGE_KEY, TOP_CTA_TEST_ATTRIBUTE);
  return assigned === "a" || assigned === "b" ? assigned : null;
}

export function topCtaTestMetadata(): { cta_test: string; cta_group: TopCtaGroup } | Record<string, never> {
  const group = currentTopCtaGroup();
  return group ? { cta_test: TOP_CTA_TEST_VERSION, cta_group: group } : {};
}
