import { numbersOf } from './datePicker.ts';
import { currentLocale, isVietnamese } from './format.ts';

// Month and date helpers in Vietnam time (UTC+7), the time zone the API uses for its "month" filter.
// A month is a "YYYY-MM" string, a day for <input type="date"> is "YYYY-MM-DD".

const TIME_ZONE = 'Asia/Ho_Chi_Minh';

// The "en-CA" locale writes dates as YYYY-MM-DD.
const dayParts = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: TIME_ZONE,
});

// These three follow the user's language. The months are built in UTC, so no time zone can shift them.
const monthLabel = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(currentLocale(), { ...options, timeZone: 'UTC' });
function firstOfMonth(month: string) {
  const [year, number] = numbersOf(month);
  return new Date(Date.UTC(year, number - 1, 1));
}

// Today in Vietnam: "2026-10-28"
export function todayInput() {
  return dayParts.format(new Date());
}

// This month in Vietnam: "2026-10"
export function currentMonth() {
  return todayInput().slice(0, 7);
}

// shiftMonth('2026-12', 1) -> "2027-01"
export function shiftMonth(month: string, delta: number) {
  const [year, number] = numbersOf(month);
  const shifted = new Date(Date.UTC(year, number - 1 + delta, 1));
  return shifted.toISOString().slice(0, 7);
}

// Vietnamese, French and Spanish write a month with a small letter, which is right only inside a sentence
const withCapital = (text: string) => text.charAt(0).toLocaleUpperCase(currentLocale()) + text.slice(1);

// "2026-10" -> "October 2026", for a sentence ("tháng 10 năm 2026")
export function formatMonth(month: string) {
  return monthLabel({ month: 'long', year: 'numeric' }).format(firstOfMonth(month));
}

// The same where the month stands alone or starts a line ("Tháng 10 năm 2026")
export const formatMonthTitle = (month: string) => withCapital(formatMonth(month));

// "2026-10-25" -> "Sunday, 25 October", in Vietnamese "Chủ Nhật, 25 tháng 10"
export function formatWeekday(day: string) {
  return withCapital(monthLabel({ weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${day}T00:00:00Z`)));
}

// "2026-10" -> "October" (a month alone, inside a year that is already on screen)
export function formatMonthName(month: string) {
  return withCapital(monthLabel({ month: 'long' }).format(firstOfMonth(month)));
}

// "2026-10" -> "Oct" (chart axis labels). In Vietnamese "T10": the short name of Intl is "Tháng 10", too long for twelve of them.
export function formatMonthShort(month: string) {
  return isVietnamese() ? `T${Number(month.slice(5))}` : monthLabel({ month: 'short' }).format(firstOfMonth(month));
}

// An ISO date from the API -> the Vietnam day for an <input type="date">: "2026-10-27T20:00:00.000Z" -> "2026-10-28"
export function toDateInput(date: string | Date) {
  return dayParts.format(new Date(date));
}

// The years the app works with: the API refuses days outside them (server/src/core/time/month.ts)
export const MIN_YEAR = 1970;
export const MAX_YEAR = 2100;

// true for a "YYYY-MM-DD" that the API accepts: a day that exists ("2026-02-30" has the right shape, but Date.UTC
// would quietly turn it into March 2nd) in a year from MIN_YEAR to MAX_YEAR
export function isAppDay(text?: string | null) {
  if (!text || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const [year, month, day] = numbersOf(text);
  const isReal = new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10) === text;
  return isReal && year >= MIN_YEAR && year <= MAX_YEAR;
}

// true for a "YYYY-MM" that the API accepts
export const isAppMonth = (text: string) => isAppDay(`${text}-01`);

// A day from an <input type="date"> -> the ISO 8601 text the API expects (noon in Vietnam, so the day cannot shift).
export function fromDateInput(day: string) {
  return `${day}T12:00:00+07:00`;
}

// The hour of the day in Vietnam (0-23), whatever the clock of the device says. `now` is only given by tests.
export function vietnamHour(now = new Date()) {
  return new Date(now.getTime() + 7 * 60 * 60 * 1000).getUTCHours();
}

// The part of the day in Vietnam (the greeting of the Dashboard has these names in dashboard.greeting)
export function partOfDay(now?: Date) {
  const hour = vietnamHour(now);
  if (hour < 5) return 'night';
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}
