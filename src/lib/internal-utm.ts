// 社内向け管理画面 (/internal/numbers/utm) の UTM リンク生成・分類・検証ロジック。
// 分類ルールは docs/acquisition-medium-daily-report.md と一致させる。

export const UTM_SITE_ORIGIN = "https://www.watashi-torisetsu.com";

export type UtmLinkType = "web" | "line";
export type UtmLinkStatus = "active" | "paused" | "archived";
export type UtmChannelCategory = "paid" | "organic" | "unknown";

export interface UtmLinkRecord {
  id: string;
  label: string;
  linkType: UtmLinkType;
  basePath: string;
  liffId: string | null;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmContent: string | null;
  note: string | null;
  status: UtmLinkStatus;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UtmLinkInput {
  label: string;
  linkType: UtmLinkType;
  basePath: string;
  liffId?: string | null;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmContent?: string | null;
  note?: string | null;
  status?: UtmLinkStatus;
}

export const PAID_MEDIUMS = [
  "paid_social",
  "paid_search",
  "paid_video",
  "paid_display",
  "paid",
  "cpc",
  "ppc",
  "cpm",
  "cpv",
  "cpa",
  "display",
  "retargeting",
  "remarketing",
] as const;

export const ORGANIC_MEDIUMS = [
  "organic_social",
  "organic_video",
  "organic_referral",
  "organic_search",
  "organic",
] as const;

const PAID_MEDIUM_SET = new Set<string>(PAID_MEDIUMS);
const ORGANIC_MEDIUM_SET = new Set<string>(ORGANIC_MEDIUMS);

export const UTM_SOURCE_PRESETS = [
  { value: "x", label: "X (旧Twitter)" },
  { value: "tiktok", label: "TikTok" },
  { value: "instagram", label: "Instagram" },
  { value: "meta", label: "Meta (IG/FB広告)" },
  { value: "youtube", label: "YouTube" },
  { value: "line", label: "LINE" },
  { value: "note", label: "note" },
  { value: "google", label: "Google" },
  { value: "influencer", label: "インフルエンサー" },
] as const;

export const UTM_MEDIUM_PRESETS: readonly {
  value: string;
  label: string;
  category: Exclude<UtmChannelCategory, "unknown">;
}[] = [
  { value: "paid_social", label: "paid_social（SNS広告・基本）", category: "paid" },
  { value: "paid_video", label: "paid_video（動画広告）", category: "paid" },
  { value: "paid_search", label: "paid_search（検索広告）", category: "paid" },
  { value: "retargeting", label: "retargeting（リターゲティング）", category: "paid" },
  { value: "organic_social", label: "organic_social（SNS通常投稿・プロフ）", category: "organic" },
  { value: "organic_video", label: "organic_video（ショート動画通常投稿）", category: "organic" },
  { value: "organic_referral", label: "organic_referral（記事・外部紹介・LINE）", category: "organic" },
  { value: "organic_search", label: "organic_search（検索）", category: "organic" },
];

export const UTM_BASE_PATH_PRESETS = [
  { value: "/", label: "/（日本語トップ）" },
  { value: "/diagnosis", label: "/diagnosis（診断開始・日本語）" },
  { value: "/types", label: "/types（32タイプ一覧・日本語）" },
  { value: "/articles", label: "/articles（記事一覧・日本語）" },
  { value: "/ko", label: "/ko（韓国語トップ）" },
  { value: "/en", label: "/en（英語トップ）" },
  { value: "/id", label: "/id（インドネシア語トップ）" },
] as const;

export const UTM_STATUS_LABELS: Record<UtmLinkStatus, string> = {
  active: "運用中",
  paused: "停止中",
  archived: "終了",
};

export const UTM_CHANNEL_LABELS: Record<UtmChannelCategory, string> = {
  paid: "広告",
  organic: "自然流入",
  unknown: "不明（要修正）",
};

/** utm_medium から集計上のチャネル分類（広告 / 自然流入 / 不明）を判定する。 */
export function classifyUtmMedium(medium: string | null | undefined): UtmChannelCategory {
  const normalized = (medium ?? "").trim().toLowerCase();
  if (!normalized) return "unknown";
  if (PAID_MEDIUM_SET.has(normalized)) return "paid";
  if (ORGANIC_MEDIUM_SET.has(normalized)) return "organic";
  return "unknown";
}

/** ベースパスを `/` 始まりの安全なパスに正規化する。 */
export function normalizeUtmBasePath(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "/";
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    try {
      const parsed = new URL(trimmed);
      return parsed.pathname.startsWith("/") ? parsed.pathname : `/${parsed.pathname}`;
    } catch {
      return "/";
    }
  }
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

/**
 * Web または LINE LIFF の UTM 付き URL を生成する。
 * LINE LIFF の場合は `liff.state` にクエリを退避する（app/layout.tsx のキャプチャ仕様に準拠）。
 */
export function buildUtmUrl(input: {
  linkType: UtmLinkType;
  basePath: string;
  liffId?: string | null;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmContent?: string | null;
}): string {
  const source = input.utmSource.trim();
  const medium = input.utmMedium.trim();
  const campaign = input.utmCampaign.trim();
  const content = input.utmContent?.trim() || "";
  if (!source) return "";

  const params = new URLSearchParams();
  params.set("utm_source", source);
  if (medium) params.set("utm_medium", medium);
  if (campaign) params.set("utm_campaign", campaign);
  if (content) params.set("utm_content", content);

  const query = params.toString();

  if (input.linkType === "line") {
    const liffId = input.liffId?.trim() || "{LIFF_ID}";
    const basePath = normalizeUtmBasePath(input.basePath);
    const stateValue = basePath === "/" ? `?${query}` : `${basePath}?${query}`;
    return `https://liff.line.me/${encodeURIComponent(liffId)}?liff.state=${encodeURIComponent(stateValue)}`;
  }

  const basePath = normalizeUtmBasePath(input.basePath);
  return `${UTM_SITE_ORIGIN}${basePath}?${query}`;
}

/** 入力値のバリデーション（API・フロント共通）。エラーがあれば理由文字列を返す。 */
export function validateUtmLinkInput(input: Partial<UtmLinkInput>): string | null {
  const label = (input.label ?? "").trim();
  if (!label || label.length > 120) {
    return "用途・管理名は1〜120文字で入力してください。";
  }

  const linkType = input.linkType ?? "web";
  if (linkType !== "web" && linkType !== "line") {
    return "リンク種別は web または line を選んでください。";
  }

  const basePath = normalizeUtmBasePath(input.basePath ?? "/");
  if (!basePath.startsWith("/") || basePath.length > 200 || /\s/.test(basePath)) {
    return "着地先パスは空白を含まない / 始まりのパス（200文字以内）にしてください。";
  }

  const liffId = (input.liffId ?? "").trim();
  if (linkType === "line" && liffId.length > 100) {
    return "LIFF ID は100文字以内で入力してください。";
  }

  const utmSource = (input.utmSource ?? "").trim();
  if (!utmSource || utmSource.length > 100 || /\s/.test(utmSource)) {
    return "utm_source は空白を含まない1〜100文字で入力してください。";
  }

  const utmMedium = (input.utmMedium ?? "").trim();
  if (!utmMedium || utmMedium.length > 100 || /\s/.test(utmMedium)) {
    return "utm_medium は空白を含まない1〜100文字で入力してください。";
  }

  const utmCampaign = (input.utmCampaign ?? "").trim();
  if (!utmCampaign || utmCampaign.length > 120 || /\s/.test(utmCampaign)) {
    return "utm_campaign は空白を含まない1〜120文字で入力してください。";
  }

  const utmContent = (input.utmContent ?? "").trim();
  if (utmContent.length > 120 || /\s/.test(utmContent)) {
    return "utm_content は空白を含まない120文字以内で入力してください。";
  }

  const note = input.note ?? "";
  if (note.length > 500) {
    return "メモは500文字以内で入力してください。";
  }

  if (
    input.status !== undefined &&
    input.status !== "active" &&
    input.status !== "paused" &&
    input.status !== "archived"
  ) {
    return "ステータスが不正です。";
  }

  return null;
}

/** 初期導入用のスタータープリセット（管理表が空のときにワンクリック投入できる）。 */
export const STARTER_UTM_PRESETS: readonly UtmLinkInput[] = [
  {
    label: "X広告 訴求軸A（32タイプ）",
    linkType: "web",
    basePath: "/",
    utmSource: "x",
    utmMedium: "paid_social",
    utmCampaign: "202602_x_32types_a",
    utmContent: "cr01",
    note: "X広告 静止画・4枚組テスト用",
    status: "active",
  },
  {
    label: "X プロフィール固定リンク",
    linkType: "web",
    basePath: "/",
    utmSource: "x",
    utmMedium: "organic_social",
    utmCampaign: "profile_bio",
    note: "公式Xプロフィール欄",
    status: "active",
  },
  {
    label: "TikTok プロフィールリンク",
    linkType: "web",
    basePath: "/",
    utmSource: "tiktok",
    utmMedium: "organic_social",
    utmCampaign: "bio_link",
    note: "公式TikTokプロフィール欄",
    status: "active",
  },
  {
    label: "Instagram プロフィールリンク",
    linkType: "web",
    basePath: "/",
    utmSource: "instagram",
    utmMedium: "organic_social",
    utmCampaign: "profile_bio",
    note: "公式Instagramプロフィール欄",
    status: "active",
  },
  {
    label: "Meta広告（IG/FB）テスト",
    linkType: "web",
    basePath: "/",
    utmSource: "meta",
    utmMedium: "paid_social",
    utmCampaign: "202602_meta_purchase_a",
    utmContent: "cr01",
    note: "Meta Purchase最適化テスト用",
    status: "active",
  },
  {
    label: "LINE リッチメニュー（診断ボタン）",
    linkType: "line",
    basePath: "/",
    liffId: "",
    utmSource: "line",
    utmMedium: "organic_referral",
    utmCampaign: "rich_menu",
    note: "LIFF ID を設定して利用",
    status: "active",
  },
];

function escapeCsvCell(value: string): string {
  const needsQuote = /[",\r\n]/.test(value);
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return needsQuote ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** Excel でも文字化けしない UTF-8 BOM 付き CSV 文字列を生成する。 */
export function buildUtmCsv(links: readonly UtmLinkRecord[]): string {
  const header = [
    "用途・管理名",
    "ステータス",
    "チャネル分類",
    "媒体(utm_source)",
    "種別(utm_medium)",
    "キャンペーン(utm_campaign)",
    "CR識別(utm_content)",
    "リンク種別",
    "着地先パス",
    "生成URL",
    "メモ",
    "作成日",
  ];
  const rows = links.map((link) => {
    const channel = UTM_CHANNEL_LABELS[classifyUtmMedium(link.utmMedium)];
    const url = buildUtmUrl(link);
    return [
      link.label,
      UTM_STATUS_LABELS[link.status],
      channel,
      link.utmSource,
      link.utmMedium,
      link.utmCampaign,
      link.utmContent ?? "",
      link.linkType.toUpperCase(),
      link.basePath,
      url,
      link.note ?? "",
      link.createdAt.slice(0, 10),
    ]
      .map(escapeCsvCell)
      .join(",");
  });
  return `\uFEFF${[header.map(escapeCsvCell).join(","), ...rows].join("\r\n")}`;
}
