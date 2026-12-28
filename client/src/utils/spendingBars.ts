import type { Daily, Summary } from '../api/types.ts';
import { daySpending, isAhead } from './reports.ts';
import { daysOfMonth, formatDayTitle, formatMonthChosen, formatMonthName, formatMonthShort } from './vnDate.ts';

// One column of the chart of the spending (components/Chart/SpendingBars.tsx). actual: what was really spent. saving: what was set
// aside for savings, below 0 when more was taken back.
export interface SpendingBar {
  key: string;
  name: string; // above the chart: "Sunday, 25/10"
  short: string; // under the column
  actual: number;
  saving: number;
  ahead?: boolean; // a day that has not come yet
}

type Amounts = Pick<SpendingBar, 'actual' | 'saving'>;

// What it adds to the expense of its month
export const totalOf = ({ actual, saving }: Amounts) => actual + saving;

// What went out, which is the height of the column: savings taken back do not undo what was spent
export const spentOn = (bar: Amounts) => daySpending({ total: totalOf(bar), saving: bar.saving });

const USUAL_DAYS = 0.85; // so many of the days with spending are never cut
const ROOM = 1.5; // over the largest of them
const FAR_ABOVE = 1.12; // a column only a little higher is not worth cutting

// The amount at the upper edge of the chart, and the average of what was really spent. cuts: a day with the rent in it would leave
// all the others flat, so the edge can lie below the largest one. The bars are days then, and months without it.
export function barScale(bars: SpendingBar[], cuts: boolean) {
  const largest = Math.max(1, ...bars.map(spentOn));
  const sorted = bars.map(spentOn).filter(Boolean).sort((a, b) => a - b);
  const usual = sorted[Math.floor(sorted.length * USUAL_DAYS)] ?? largest;
  const edge = Math.min(largest, usual * ROOM);
  const known = bars.filter(({ ahead }) => !ahead);
  // Whole months before the first one with an entry are not months without spending: there was no book yet
  const counted = cuts ? known : known.slice(Math.max(0, known.findIndex((bar) => spentOn(bar) > 0)));
  return {
    top: cuts && sorted.length > 5 && largest > edge * FAR_ABOVE ? edge : largest,
    average: counted.reduce((sum, { actual }) => sum + actual, 0) / Math.max(counted.length, 1),
  };
}

export const dayBars = (days: Daily['days']): SpendingBar[] =>
  days.map(({ date, actual, saving }) => ({
    key: date,
    name: formatDayTitle(date),
    short: String(Number(date.slice(8))),
    actual,
    saving,
    ahead: isAhead(date, spentOn({ actual, saving })),
  }));

// The columns of a month while its days are on their way
export const waitingDays = (month: string): Daily['days'] => daysOfMonth(month).map((date) => ({ date, total: 0, actual: 0, saving: 0 }));

type Month = Pick<Summary['byMonth'][number], 'month' | 'expense'> & { saving?: number };

// saving is missing for some minutes after a deploy, when the API can be older than the app.
// ofOneYear: the year stands beside the chart already.
export const monthBars = (months: Month[], ofOneYear = false): SpendingBar[] =>
  months.map(({ month, expense, saving = 0 }) => ({
    key: month,
    name: ofOneYear ? formatMonthName(month) : formatMonthChosen(month),
    short: ofOneYear ? String(Number(month.slice(5))) : formatMonthShort(month),
    actual: expense - saving,
    saving,
  }));
