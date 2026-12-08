// 社内向け数値画面の「月の推移」: 流入別の友達診断率 (日別)。型と、升目の足し直し。
// 画面 (NumbersDaily) と API の両方から使う。DB 側は「属性」と同じ関数
// (internal_numbers_demographics) を 1 日ずつ呼ぶだけで、SQL は足していない。
//
// 数え方は「診断した日ごと」: その日に診断した人のうち、友達の回答を 1 件以上もらった人の割合。
// 上の日別実績の「友達診断率」と同じで、あとから回答が届くと過去の日の値は増える
// (8 日前より古い日は、その時点の控えのまま動かない)。

import { ratio, shiftNumbersDay } from "./internal-numbers";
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
/** 目標の率。これ以上の日を目立たせる。 */
export const FRIEND_RATE_TARGET = 0.1;
export const FRIEND_RATE_DAILY_FLOOR = 0.093;
export const FRIEND_RATE_WINDOW_DAYS = 7;
export const FRIEND_RATE_DEADLINE = "2026-12-31";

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

/** 今日を除く直近 7 日の合計率と、日別の最低率で判定する。 */
export function friendRateJudgement(
  days: FriendSourcesDay[],
  today: string,
): {
  from: string;
  to: string;
  complete: boolean;
  rate: number | null;
  friendOwners: number;
  diagnosers: number;
  lowest: { day: string; rate: number } | null;
  passed: boolean;
} {
  const from = shiftNumbersDay(today, -FRIEND_RATE_WINDOW_DAYS);
  const to = shiftNumbersDay(today, -1);
  const byDay = new Map(days.map((entry) => [entry.day, entry.all]));
  let complete = true;
  let friendOwners = 0;
  let diagnosers = 0;
  let lowest: { day: string; rate: number } | null = null;

  for (let day = from; day <= to; day = shiftNumbersDay(day, 1)) {
    const count = byDay.get(day);
    if (!count) {
      complete = false;
      continue;
    }
    friendOwners += count.friendOwners;
    diagnosers += count.diagnosers;
    const dailyRate = ratio(count.friendOwners, count.diagnosers);
    if (dailyRate === null) complete = false;
    else if (lowest === null || dailyRate < lowest.rate) lowest = { day, rate: dailyRate };
  }

  const rate = ratio(friendOwners, diagnosers);
  const passed =
    complete && rate !== null && rate >= FRIEND_RATE_TARGET &&
    lowest !== null && lowest.rate >= FRIEND_RATE_DAILY_FLOOR;
  return { from, to, complete, rate, friendOwners, diagnosers, lowest, passed };
}
