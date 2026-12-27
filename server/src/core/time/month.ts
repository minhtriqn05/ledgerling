// The calendar of the app: days ("2026-10-15"), months ("2026-10") and years ("2026") in Vietnam time, which is UTC+7 all
// year (no daylight saving). They are texts of one format, so comparing two of them compares the days.
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;
// The same for a MongoDB pipeline that needs a day
export const VIETNAM_TIMEZONE = "+07:00";

export const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
const DAY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

// The years the app works with. A date far outside of them is a typing mistake.
export const MIN_YEAR = 1970;
export const MAX_YEAR = 2100;

type Parts = [year: number, month: number, day: number];
const partsOf = (text: string) => text.split("-").map(Number) as Parts;
const dayOf = (time: number) => new Date(time).toISOString().slice(0, 10);

// false for days that do not exist like "2026-02-30" (Date.UTC would quietly turn it into March 2nd)
function isValidDay(day: string): boolean {
  if (!DAY_REGEX.test(day)) return false;
  const [year, month, date] = partsOf(day);
  return dayOf(Date.UTC(year, month - 1, date)) === day;
}

export function isAppDay(day: string): boolean {
  const year = Number(day.slice(0, 4));
  return isValidDay(day) && year >= MIN_YEAR && year <= MAX_YEAR;
}

// ----- Days -----

// 00:00 of the day in Vietnam time: "2026-10-15" -> 2026-10-14T17:00Z
export function dayStart(day: string): Date {
  const [year, month, date] = partsOf(day);
  return new Date(Date.UTC(year, month - 1, date) - VIETNAM_OFFSET_MS);
}

// A day moved by some days: addDays("2026-10-31", -6) -> "2026-10-25"
export function addDays(day: string, delta: number): string {
  const [year, month, date] = partsOf(day);
  return dayOf(Date.UTC(year, month - 1, date + delta));
}

// 00:00 of the next day, used as an exclusive end
export const nextDayStart = (day: string) => dayStart(addDays(day, 1));

// 12:00 of the day, like the dates from the forms: "2026-10-15" -> 2026-10-15T05:00Z
export const dayNoon = (day: string) => new Date(dayStart(day).getTime() + 12 * 60 * 60 * 1000);

// A moment as its day in Vietnam time: 2026-10-14T17:00Z -> "2026-10-15"
export const vietnamDay = (moment: Date) => dayOf(moment.getTime() + VIETNAM_OFFSET_MS);
export const todayInVietnam = () => vietnamDay(new Date());

// A moment as "YYYY-MM-DD HH:mm" in Vietnam time: 2026-10-27T05:30Z -> "2026-10-27 12:30"
export const formatVietnamDateTime = (moment: Date) =>
  new Date(moment.getTime() + VIETNAM_OFFSET_MS).toISOString().slice(0, 16).replace("T", " ");

// ----- Months and years -----

export const currentMonth = () => todayInVietnam().slice(0, 7);
export const currentYear = () => todayInVietnam().slice(0, 4);

// shiftMonth("2026-03", -5) -> "2025-10". Date.UTC moves to the right year by itself.
export function shiftMonth(month: string, delta: number): string {
  const [year, number] = partsOf(month);
  return dayOf(Date.UTC(year, number - 1 + delta, 1)).slice(0, 7);
}

// Months in a row: monthsFrom("2026-11", 3) -> ["2026-11", "2026-12", "2027-01"]
export const monthsFrom = (first: string, count: number) => Array.from({ length: count }, (_, i) => shiftMonth(first, i));

// "2026-10" -> { from: 2026-09-30T17:00Z, to: 2026-10-31T17:00Z }. to is exclusive.
export const monthRange = (month: string) => ({ from: dayStart(`${month}-01`), to: dayStart(`${shiftMonth(month, 1)}-01`) });

// How many days a month has: "2026-02" -> 28. Day 0 of the next month is the last day of this one.
export function daysInMonth(month: string): number {
  const [year, number] = partsOf(month);
  return new Date(Date.UTC(year, number, 0)).getUTCDate();
}

// Every day of a month, in order: "2026-02" -> ["2026-02-01", ..., "2026-02-28"]
export const monthDays = (month: string) => Array.from({ length: daysInMonth(month) }, (_, i) => addDays(`${month}-01`, i));

// How far a month has come (today can be any day, for the tests):
// - elapsedDays: days that have started, today included (a past month: all of them, a future month: 0)
// - completedDays: days that are over, today excluded
export function monthProgress(month: string, today = todayInVietnam()) {
  const total = daysInMonth(month);
  const now = today.slice(0, 7);
  if (month < now) return { daysInMonth: total, elapsedDays: total, completedDays: total };
  if (month > now) return { daysInMonth: total, elapsedDays: 0, completedDays: 0 };
  const day = Number(today.slice(8));
  return { daysInMonth: total, elapsedDays: day, completedDays: day - 1 };
}

// The part of the month before that a month is compared with: { from, to }, to is exclusive. A running month has only some of
// its days, so it is compared with the same days: 1-15 October with 1-15 September. From its last day on, a month is
// compared with the whole month before, like every finished one.
export function comparedRange(month: string, today = todayInVietnam()) {
  const previous = shiftMonth(month, -1);
  const whole = monthRange(previous);
  const { daysInMonth: total, elapsedDays } = monthProgress(month, today);
  // On 30 March there is no 30 February: all of February then
  if (elapsedDays === 0 || elapsedDays >= Math.min(total, daysInMonth(previous))) return whole;
  return { from: whole.from, to: nextDayStart(addDays(`${previous}-01`, elapsedDays - 1)) };
}

// The ISO week of a day: "2026-10-31" -> "2026-W44". An ISO week starts on Monday and belongs to the year that holds its
// Thursday, so "2026-01-01" is in "2026-W01" and "2027-01-01" is in "2026-W53".
export function isoWeekKey(day: string): string {
  const weekday = new Date(day).getUTCDay() || 7; // Monday = 1 ... Sunday = 7
  const thursday = new Date(addDays(day, 4 - weekday));
  const year = thursday.getUTCFullYear();
  const week = Math.ceil(((thursday.getTime() - Date.UTC(year, 0, 1)) / 86400000 + 1) / 7);
  return `${year}-W${String(week).padStart(2, "0")}`;
}
