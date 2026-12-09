// /api/birth-profile が受け取る出生データの形を確かめる。信頼できない入力 (リクエスト body) を
// そのまま保存しない。画面 (BirthProfileForm / UnmeiBirthChat) が送る形はすべて通る:
//   birth_date "YYYY-MM-DD" / birth_time "HH:MM" または "HH:MM:SS" (保存済みの値の再送) /
//   prefecture・city は短い文字列 / latitude・longitude は数値。

export type BirthProfileInput = {
  birth_date: string;
  birth_time: string | null;
  time_unknown: boolean;
  prefecture: string | null;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  place_unknown: boolean;
};

export type BirthProfileInputResult =
  | { ok: true; value: BirthProfileInput }
  | { ok: false; error: string };

const OLDEST_BIRTH_YEAR = 1900;
const PLACE_TEXT_MAX_LENGTH = 100;
const DAY_MS = 24 * 60 * 60 * 1000;

function isBirthDate(value: string, now: Date): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const time = Date.UTC(year, month - 1, day);
  const date = new Date(time);
  // 2 月 30 日のような、暦にない日付を弾く。
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return false;
  }
  // 未来の日付は不可。時差の分だけ 1 日の余裕を持たせる。
  return year >= OLDEST_BIRTH_YEAR && time <= now.getTime() + DAY_MS;
}

function placeText(value: unknown): string | null | undefined {
  if (typeof value !== "string") return null;
  return value.length <= PLACE_TEXT_MAX_LENGTH ? value : undefined;
}

function coordinate(value: unknown, limit: number): number | null | undefined {
  if (typeof value !== "number") return null;
  return Number.isFinite(value) && Math.abs(value) <= limit ? value : undefined;
}

export function parseBirthProfileInput(
  body: Record<string, unknown>,
  now: Date = new Date(),
): BirthProfileInputResult {
  if (typeof body.birth_date !== "string" || !body.birth_date) {
    return { ok: false, error: "birth_date required" };
  }
  if (!isBirthDate(body.birth_date, now)) {
    return { ok: false, error: "birth_date is invalid" };
  }

  const time_unknown = body.time_unknown === true;
  const birth_time =
    time_unknown || typeof body.birth_time !== "string" ? null : body.birth_time;
  if (birth_time !== null && !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(birth_time)) {
    return { ok: false, error: "birth_time is invalid" };
  }

  const prefecture = placeText(body.prefecture);
  const city = placeText(body.city);
  if (prefecture === undefined || city === undefined) {
    return { ok: false, error: "birth place is too long" };
  }
  const latitude = coordinate(body.latitude, 90);
  const longitude = coordinate(body.longitude, 180);
  if (latitude === undefined || longitude === undefined) {
    return { ok: false, error: "birth place coordinates are invalid" };
  }

  return {
    ok: true,
    value: {
      birth_date: body.birth_date,
      birth_time,
      time_unknown,
      prefecture,
      city,
      latitude,
      longitude,
      place_unknown: body.place_unknown === true,
    },
  };
}
