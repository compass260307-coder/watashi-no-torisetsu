// 社内向け数値画面の「属性」(年代・性別ごとの数字)。型と、升目の足し直し。
// 画面 (NumbersDemographics) と API の両方から使う。DB 側は
// supabase/migrations/20261129130000_internal_numbers_demographics.sql。

import type { ProfileAgeGroup, ProfileGender } from "./diagnosis-profile";

/**
 * 年代・性別が 1 日分そろっている最初の日。これより前の日は選べない
 * (保存し始めたのは 2026-11-25 の 19:48 で、その日は大半が未回答になるため)。
 */
export const DEMOGRAPHICS_EARLIEST_DAY = "2026-11-26";
/** 1 回に数える日数の上限 (DB 側の上限と同じ)。 */
export const DEMOGRAPHICS_MAX_DAYS = 31;

export type DemographicsSource =
  "x" | "tiktok" | "friend" | "search" | "direct" | "other";

/** 年代 × 性別 × 流入 × キャンペーンの 1 升。'' は未回答 (キャンペーンは X 広告以外)。 */
export interface DemographicsCell {
  age: ProfileAgeGroup | "";
  gender: ProfileGender | "";
  source: DemographicsSource;
  campaign: string;
  diagnosers: number;
  /** 何かを買った人。 */
  purchasers: number;
  /** 完全版を買った人。 */
  purchasers_full: number;
  net: number;
  /** 友達の回答を 1 件以上もらった人。 */
  friend_owners: number;
  /** 2 件以上もらった人。 */
  friend_owners_2: number;
}

export interface DemographicsPayload {
  from: string;
  to: string;
  today: string;
  cells: DemographicsCell[];
}

export const DEMOGRAPHICS_AGES: { key: ProfileAgeGroup | ""; label: string }[] =
  [
    { key: "10s", label: "10代" },
    { key: "20s_early", label: "20代前半" },
    { key: "20s_late", label: "20代後半" },
    { key: "30s", label: "30代" },
    { key: "40s", label: "40代" },
    { key: "50s_plus", label: "50代以上" },
    { key: "", label: "未回答" },
  ];

export const DEMOGRAPHICS_GENDERS: {
  key: ProfileGender | "";
  label: string;
}[] = [
  { key: "female", label: "女性" },
  { key: "male", label: "男性" },
  { key: "other", label: "その他" },
  { key: "", label: "未回答" },
];

export const DEMOGRAPHICS_SOURCES: {
  key: DemographicsSource;
  label: string;
}[] = [
  { key: "x", label: "X広告" },
  { key: "tiktok", label: "TikTok広告" },
  { key: "search", label: "検索" },
  { key: "direct", label: "直接・不明" },
  { key: "friend", label: "友達の招待" },
  { key: "other", label: "そのほか" },
];

/** どの流入の人だけを見るか。nonad は、数値画面の「広告以外」と同じ (X・TikTok 以外)。 */
export type DemographicsFilter = "all" | "x" | "nonad" | "friend";

export function filterDemographics(
  cells: DemographicsCell[],
  filter: DemographicsFilter,
): DemographicsCell[] {
  if (filter === "all") return cells;
  return cells.filter((cell) =>
    filter === "x"
      ? cell.source === "x"
      : filter === "friend"
        ? cell.source === "friend"
        : cell.source !== "x" && cell.source !== "tiktok",
  );
}

export interface DemographicsTotals {
  diagnosers: number;
  purchasers: number;
  purchasersFull: number;
  net: number;
  friendOwners: number;
  friendOwners2: number;
  /** 年代を答えた人のうちの、10代・20代・30代以上の人数。 */
  teens: number;
  twenties: number;
  older: number;
}

const EMPTY: DemographicsTotals = {
  diagnosers: 0,
  purchasers: 0,
  purchasersFull: 0,
  net: 0,
  friendOwners: 0,
  friendOwners2: 0,
  teens: 0,
  twenties: 0,
  older: 0,
};

function add(
  totals: DemographicsTotals,
  cell: DemographicsCell,
): DemographicsTotals {
  const twenties = cell.age === "20s_early" || cell.age === "20s_late";
  const older =
    cell.age === "30s" || cell.age === "40s" || cell.age === "50s_plus";
  return {
    diagnosers: totals.diagnosers + cell.diagnosers,
    purchasers: totals.purchasers + cell.purchasers,
    purchasersFull: totals.purchasersFull + cell.purchasers_full,
    net: totals.net + cell.net,
    friendOwners: totals.friendOwners + cell.friend_owners,
    friendOwners2: totals.friendOwners2 + cell.friend_owners_2,
    teens: totals.teens + (cell.age === "10s" ? cell.diagnosers : 0),
    twenties: totals.twenties + (twenties ? cell.diagnosers : 0),
    older: totals.older + (older ? cell.diagnosers : 0),
  };
}

export function sumDemographics(cells: DemographicsCell[]): DemographicsTotals {
  return cells.reduce(add, EMPTY);
}

/** 升目を、渡した分け方 (年代・性別・流入・キャンペーン) ごとに足す。 */
export function groupDemographics(
  cells: DemographicsCell[],
  keyOf: (cell: DemographicsCell) => string,
): Map<string, DemographicsTotals> {
  const groups = new Map<string, DemographicsTotals>();
  for (const cell of cells) {
    const key = keyOf(cell);
    groups.set(key, add(groups.get(key) ?? EMPTY, cell));
  }
  return groups;
}

/** 期間の日数 (両端を含む)。 */
export function demographicsSpanDays(from: string, to: string): number {
  return (
    Math.round(
      (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
        86_400_000,
    ) + 1
  );
}
