import type { AnswerOf, MetaOf, User } from '../api/types.ts';
import { allCategories, allDebts, allGoals, allTags, allTemplates, allWallets, budgetsOf, dailyOf, insightsOf, recentOf, summaryOf } from '../data/queries.ts';
import { queryClient } from '../data/queryClient.ts';
import { currentMonth, shiftMonth, todayInput } from '../utils/vnDate.ts';

// What "Try the demo" shows while the server still sleeps: the answers the API gives about the demo account on this day of a month,
// packed by server/src/packDemo.ts from the script that fills the account. Only this one file is downloaded, and only then.

export interface PackedDemo {
  month: string;
  user: User;
  meta: MetaOf<'POST /auth/demo'>;
  dashboard: AnswerOf<'GET /dashboard'>;
  lookups: Required<Pick<AnswerOf<'GET /lookups'>, 'categories' | 'templates' | 'tags'>>;
}

const monthsBetween = (from: string, to: string) => {
  const count = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5));
  return count(to) - count(from);
};
const daysIn = (month: string) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();

// The same data with every month moved, so the packed one becomes this month. The 31st of a month without one is its last day.
export function movedTo(month: string, text: string): PackedDemo {
  const packed = (JSON.parse(text) as PackedDemo).month;
  const by = monthsBetween(packed, month);
  const moved = text.replace(/"(\d{4}-(?:0[1-9]|1[0-2]))(?:-(\d\d))?(?=["T])/g, (_, from: string, day?: string) => {
    const to = shiftMonth(from, by);
    return `"${to}${day ? `-${String(Math.min(Number(day), daysIn(to))).padStart(2, '0')}` : ''}`;
  });
  const demo = JSON.parse(moved) as PackedDemo;
  const { daily } = demo.dashboard;
  // Nothing has happened yet on the days that fell together
  const days = daily.days.filter(({ date }, index, all) => date !== all[index - 1]?.date);
  return { ...demo, dashboard: { ...demo.dashboard, daily: { ...daily, days } } };
}

// null: there is no file, and the page waits for the server as before
export async function loadPackedDemo() {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}demo/${todayInput().slice(8)}.json`);
    return movedTo(currentMonth(), await response.text());
  } catch {
    return null;
  }
}

// Every answer is older than any the API can give, so the pages ask as soon as they can
const LONG_AGO = { updatedAt: 1 };

export function showPackedDemo({ month, dashboard, lookups }: PackedDemo) {
  const { summary, daily, insights, budgets, recent, wallets, goals, debts } = dashboard;
  const answers: [{ key: readonly unknown[] }, unknown][] = [
    [summaryOf(month), summary],
    [dailyOf(month), daily],
    [insightsOf(month), insights],
    [budgetsOf(month), budgets],
    [recentOf(month), { items: recent }],
    [allWallets, wallets],
    [allGoals, goals],
    [allDebts, debts],
    [allCategories, lookups.categories],
    [allTemplates, lookups.templates],
    [allTags, lookups.tags],
  ];
  answers.forEach(([{ key }, answer]) => queryClient.setQueryData(key, answer, LONG_AGO));
}
