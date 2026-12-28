import type { MonthlyReport, Preferences } from '../api/types.ts';
import i18n from '../i18n/index.ts';
import { currentLocale, formatPercent, formatVnd, isVietnamese } from './format.ts';
import { numbersOf } from './datePicker.ts';
import { formatMonth, todayInput } from './vnDate.ts';

// Helpers for the Reports page: how a change is shown, and the month grid of the Calendar tab.
// A month is "YYYY-MM", a day is "YYYY-MM-DD" (Vietnam time, like everything the API sends).

// More income (or balance) is good news, more expense is bad news, and money set aside for savings is neither.
type WeekStart = Preferences['weekStartsOn'];
type DaySpending = Pick<MonthlyReport['dailyExpense'][number], 'date' | 'total'> & { saving?: number };
export interface CalendarDay {
  date: string;
  day: number;
  total: number;
  saving: number;
  level: number;
}

const GOOD_WHEN_UP: Record<string, boolean> = { income: true, balance: true, expense: false };

// What stands next to a number: how it changed from the same period of last month.
// change: in percent, but in VND for the 'balance': it can go from plus to minus, and nobody can picture "151.6% less".
// null when there was nothing in that period. kind: 'income' | 'expense' | 'balance' | 'saving'.
// direction: 'up' | 'down' | 'flat' | 'none' picks the arrow. tone: 'good' (green) | 'bad' (red) | 'neutral'.
// `label` is the short text next to the arrow ("13.6%", "New") and `description` the full sentence for screen readers, so color
// and arrow are never the only signal.
export function describeChange(change: number | null | undefined, kind: string) {
  if (change === null || change === undefined) {
    return { direction: 'none', tone: 'neutral', label: i18n.t('reports.newThisMonth'), description: i18n.t('reports.noDataLastMonth') };
  }
  const size = (kind === 'balance' ? formatVnd : formatPercent)(Math.abs(change));
  if (change === 0) return { direction: 'flat', tone: 'neutral', label: size, description: i18n.t('reports.noChange') };

  const up = change > 0;
  const news = up === GOOD_WHEN_UP[kind] ? 'good' : 'bad';
  return {
    direction: up ? 'up' : 'down',
    tone: kind in GOOD_WHEN_UP ? news : 'neutral',
    label: size,
    description: i18n.t(up ? 'reports.upFromLastMonth' : 'reports.downFromLastMonth', { size }),
  };
}

// How dark a calendar cell is: 0 for a day without spending, then 1 (the quarter of the days with the least spending) to 4 (the
// quarter with the most). Measured against the busiest day, the rent on the 1st would make all the other days equally pale.
// amounts: what was spent on each day with spending.
export function intensityLevel(total: number, amounts: number[]) {
  if (total <= 0) return 0;
  return Math.ceil((amounts.filter((amount) => amount <= total).length / amounts.length) * 4);
}

// What went out on a day of the monthly report, spent or set aside. Savings taken back lower the expense of the month,
// but they do not undo the spending of their day: a day with 200,000 spent and 2,000,000 taken back shows 200,000.
// (saving is missing for some minutes after a deploy, when the API can be older than the app.)
export function daySpending({ total, saving = 0 }: Pick<DaySpending, 'total' | 'saving'>) {
  return total - Math.min(saving, 0);
}

// A day that has not come yet, so it is no day without spending either. (A transaction can be dated ahead: its day counts.)
// spent: what went out on that day
export const isAhead = (day: string, spent: number) => spent === 0 && day > todayInput();

// The cells of a month grid whose weeks start on Monday (default) or Sunday: empty (null) cells before the 1st,
// then one cell per day. The list is padded with nulls to whole weeks, so it always has 28, 35 or 42 cells.
// dailyExpense: [{ date: 'YYYY-MM-DD', total, saving }] for every day of the month, like the monthly report.
// weekStartsOn: 'monday' | 'sunday', the user's preference.
// Returns [null | { date, day, total, saving, level }] where total is what went out that day (daySpending).
export function buildCalendar(month: string, dailyExpense: DaySpending[], weekStartsOn: WeekStart = 'monday') {
  const [year, monthNumber] = numbersOf(month);
  // getUTCDay(): 0 = Sunday ... 6 = Saturday. Monday first means Monday = 0 ... Sunday = 6; Sunday first keeps it as is.
  const firstDay = new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay();
  const offset = weekStartsOn === 'sunday' ? firstDay : (firstDay + 6) % 7;
  const amounts = dailyExpense.map(daySpending).filter((amount) => amount > 0);

  const cells: (CalendarDay | null)[] = [
    ...Array<null>(offset).fill(null),
    ...dailyExpense.map((d) => ({
      date: d.date,
      day: Number(d.date.slice(8, 10)),
      total: daySpending(d),
      saving: d.saving ?? 0,
      level: intensityLevel(daySpending(d), amounts),
    })),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

// The short names of the days of a week that starts on Monday (default) or Sunday:
// ['Mon', 'Tue', ...] or ['Sun', 'Mon', ...] in the user's language.
// In Vietnamese "T2" ... "CN": its short names ("Thứ 2") are nearly as long as the long ones, but the narrow ones are what a calendar shows.
export function weekdayLabels(weekStartsOn: WeekStart = 'monday') {
  const locale = currentLocale();
  const format = new Intl.DateTimeFormat(locale, { weekday: locale.startsWith('vi') ? 'narrow' : 'short', timeZone: 'UTC' });
  // 31 December 2023 was a Sunday, 1 January 2024 a Monday
  const first = weekStartsOn === 'sunday' ? 31 : 32;
  return Array.from({ length: 7 }, (_, index) => format.format(new Date(Date.UTC(2023, 11, first + index))));
}

// "2026-10-09" -> "9 October 2026" (the accessible name of a calendar cell)
export function formatLongDay(day: string) {
  const [year, month, dayNumber] = numbersOf(day);
  // Intl writes "9 tháng 10, 2026"
  if (isVietnamese()) return `${dayNumber} ${formatMonth(day.slice(0, 7))}`;
  return new Intl.DateTimeFormat(currentLocale(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month - 1, dayNumber))
  );
}
