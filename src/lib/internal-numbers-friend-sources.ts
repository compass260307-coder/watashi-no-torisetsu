// 社内向け数値画面の「月の推移」: 流入別の友達診断率 (日別)。型と、升目の足し直し。
// 画面 (NumbersDaily) と API の両方から使う。DB 側は「属性」と同じ関数
// (internal_numbers_demographics) を 1 日ずつ呼ぶだけで、SQL は足していない。
//
// 数え方は「診断した日ごと」: その日に診断した人のうち、友達の回答を 1 件以上もらった人の割合。
// 上の日別実績の「友達診断率」と同じで、あとから回答が届くと過去の日の値は増える
// (8 日前より古い日は、その時点の控えのまま動かない)。

import {
  DEMOGRAPHICS_EARLIEST_DAY,
  type DemographicsCell,
} from "./internal-numbers-demographics";

/**
 * 出せる最初の日。これより前の日は「属性」の控えが作られず、元の表から数えると
 * 時間切れになる (古い診断者の行は読み出しが遅い) ので、出さない。
 */
export const FRIEND_SOURCES_EARLIEST_DAY = DEMOGRAPHICS_EARLIEST_DAY;
/** 1 回に返す日数の上限 (1 か月分)。 */
export const FRIEND_SOURCES_MAX_DAYS = 31;
/** 目標の率。これ以上の日を目立たせ、続いた日数を数える。 */
export const FRIEND_RATE_TARGET = 0.1;

/** 流入の分け方。3 つを足すと全体になる。 */
export type FriendSourceGroup = "ad" | "organic" | "friend";

export const FRIEND_SOURCE_GROUPS: { key: FriendSourceGroup; label: string }[] =
  [
    { key: "ad", label: "広告" },
    { key: "organic", label: "検索・直接ほか" },
    { key: "friend", label: "友達の招待" },
  ];

export interface FriendSourceCount {
  diagnosers: number;
  /** 友達の回答を 1 件以上もらった人。 */
  friendOwners: number;
}

export interface FriendSourcesDay {
  day: string;
  all: FriendSourceCount;
  groups: Record<FriendSourceGroup, FriendSourceCount>;
}

export interface FriendSourcesPayload {
  today: string;
  /** 数えられた日 (古い順)。 */
  days: FriendSourcesDay[];
  /** 数えられなかった日。 */
  failed: string[];
}

const groupOf = (cell: DemographicsCell): FriendSourceGroup =>
  cell.source === "x" || cell.source === "tiktok"
    ? "ad"
    : cell.source === "friend"
      ? "friend"
      : "organic";

/** 1 日分の升目 (年代 × 性別 × 流入 × キャンペーン) を、流入の 3 つの組に足す。 */
export function groupFriendSources(
  day: string,
  cells: DemographicsCell[],
): FriendSourcesDay {
  const result: FriendSourcesDay = {
    day,
    all: { diagnosers: 0, friendOwners: 0 },
    groups: {
      ad: { diagnosers: 0, friendOwners: 0 },
      organic: { diagnosers: 0, friendOwners: 0 },
      friend: { diagnosers: 0, friendOwners: 0 },
    },
  };
  for (const cell of cells) {
    for (const count of [result.all, result.groups[groupOf(cell)]]) {
      count.diagnosers += cell.diagnosers;
      count.friendOwners += cell.friend_owners;
    }
  }
  return result;
}

/** 何日分かを 1 つに足す (表のいちばん上の「期間の合計」)。 */
export function sumFriendSources(days: FriendSourcesDay[]): FriendSourcesDay {
  const total = groupFriendSources("", []);
  for (const entry of days) {
    const pairs: [FriendSourceCount, FriendSourceCount][] = [
      [total.all, entry.all],
      [total.groups.ad, entry.groups.ad],
      [total.groups.organic, entry.groups.organic],
      [total.groups.friend, entry.groups.friend],
    ];
    for (const [into, from] of pairs) {
      into.diagnosers += from.diagnosers;
      into.friendOwners += from.friendOwners;
    }
  }
  return total;
}

/**
 * 全体の率が目標以上だった日が、いちばん長く続いた日数。今日 (途中) は数えない。
 * 日が抜けているところ (数えられなかった日) では、続きを切る。
 */
export function longestFriendRateRun(
  days: FriendSourcesDay[],
  today: string,
  target: number = FRIEND_RATE_TARGET,
): number {
  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const entry of [...days].sort((a, b) => a.day.localeCompare(b.day))) {
    if (entry.day >= today) break;
    const next =
      previous === null
        ? null
        : new Date(Date.parse(`${previous}T00:00:00Z`) + 86_400_000)
            .toISOString()
            .slice(0, 10);
    const reached =
      entry.all.diagnosers > 0 &&
      entry.all.friendOwners / entry.all.diagnosers >= target;
    run = reached ? (next === entry.day ? run + 1 : 1) : 0;
    best = Math.max(best, run);
    previous = entry.day;
  }
  return best;
}
