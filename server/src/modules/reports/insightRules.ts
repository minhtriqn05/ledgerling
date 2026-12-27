import { monthProgress, vietnamDay } from "../../core/time/month.ts";

// Insights are plain rules on the numbers of the month (no AI). Each one is { type, severity, message, code, params, link }.
// message is the English sentence; the client writes the sentence in the user's language from code and params.
// Everything here is a pure function of the numbers, so every rule can be tested with made-up ones.

export const INSIGHT_TYPES = ["category-up", "category-down", "budget-forecast", "no-spend-days", "savings-rate", "largest-expense"] as const;
export const INSIGHT_CODES = [
  "CATEGORY_UP", "CATEGORY_DOWN", "BUDGET_OVER", "BUDGET_FORECAST", "NO_SPEND_NONE", "NO_SPEND_DAYS",
  "SAVINGS_NO_INCOME", "SAVINGS_NEGATIVE", "SAVINGS_GOOD", "SAVINGS_LOW", "LARGEST_EXPENSE",
] as const;
// Warnings first, then good news, then neutral facts: the order they are listed in
export const SEVERITIES = ["warning", "success", "info"] as const;

export interface Insight {
  type: (typeof INSIGHT_TYPES)[number];
  severity: (typeof SEVERITIES)[number];
  message: string;
  code: (typeof INSIGHT_CODES)[number];
  params: Record<string, string | number>;
  link: string;
}

// A budget of the month with what was spent of it, on how many days, and what of it is not spent again every few days
export interface BudgetPace {
  amount: number;
  spent: number;
  dayCount: number;
  paidOnce: number;
  category: { name: string };
}

// What the rules look at in a month and in a category of it
interface Report {
  totals: { income: number; expense: number };
  noSpendDays: number;
  largestExpense: { amount: number; date: Date; category: { name?: unknown } | null } | null;
}
interface CategorySpending {
  categoryId: unknown;
  name: string;
  total: number;
  previousTotal: number;
  changePercent: number | null;
}
type Progress = ReturnType<typeof monthProgress>;

const MAX_INSIGHTS = 6;
// A category must change by this many percent (up or down) from the same days of last month to be mentioned
const CATEGORY_CHANGE_PERCENT = 20;
// Savings rate (income - what was really spent) / income: at or above this is "good"
const GOOD_SAVINGS_PERCENT = 20;
// This many days without spending is worth celebrating
const GOOD_NO_SPEND_DAYS = 5;
const MAX_BUDGET_INSIGHTS = 2;
// Spending has a pace once there were expenses on this many days
const PACE_DAYS = 3;

// 1234567 -> "1.234.567 ₫" (like the client)
const money = (amount: number) => `${String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, ".")} ₫`;

// "2026-10" -> "October 2026", "2026-10-05" -> "5 Oct"
const written = (day: string, options: Intl.DateTimeFormatOptions) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });
const monthName = (month: string) => written(`${month}-01`, { month: "long", year: "numeric" });
const dayName = (day: string) => `${Number(day.slice(8))} ${written(day, { month: "short" }).slice(0, 3)}`;

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

// Categories whose spending changed by 20% or more from the same days of last month: the one with the biggest increase and
// the one with the biggest decrease, measured in money (a +400% jump of 1.000 ₫ is not news)
function categoryInsights(month: string, categories: CategorySpending[]): Insight[] {
  const changed = categories
    .filter(({ changePercent }) => Math.abs(changePercent ?? 0) >= CATEGORY_CHANGE_PERCENT)
    .map((category) => ({ ...category, difference: category.total - category.previousTotal, percent: Math.abs(category.changePercent!) }));
  const up = changed.filter(({ difference }) => difference > 0).sort((a, b) => b.difference - a.difference)[0];
  const down = changed.filter(({ difference }) => difference < 0).sort((a, b) => a.difference - b.difference)[0];
  const linkTo = ({ categoryId }: CategorySpending) => `/transactions?month=${month}&category=${String(categoryId)}`;

  const insights: Insight[] = [];
  if (up) {
    insights.push({
      type: "category-up",
      severity: "warning",
      message: `You spent ${money(up.difference)} (${up.changePercent}%) more on ${up.name} than in the same period last month.`,
      code: "CATEGORY_UP",
      params: { amount: up.difference, percent: up.changePercent!, category: up.name },
      link: linkTo(up),
    });
  }
  if (down) {
    insights.push({
      type: "category-down",
      severity: "success",
      message: `Nice! You spent ${money(-down.difference)} (${down.percent}%) less on ${down.name} than in the same period last month.`,
      code: "CATEGORY_DOWN",
      params: { amount: -down.difference, percent: down.percent, category: down.name },
      link: linkTo(down),
    });
  }
  return insights;
}

// What a budget's category will come to by the end of the month, at the pace of spending so far. The rent and the bills are
// not paid again every day, so `paidOnce` counts as it is and only the rest is carried on. No pace yet: what was spent.
function projectedSpending({ spent, paidOnce, dayCount }: BudgetPace, { elapsedDays, daysInMonth }: Progress) {
  if (dayCount < PACE_DAYS) return spent;
  return paidOnce + ((spent - paidOnce) / elapsedDays) * daysInMonth;
}

// A forecast is not exact to the đồng: 3.847.213 -> 3.850.000. Up, so that it never falls back to the budget it passes.
function roundForecast(amount: number) {
  const step = amount < 10_000_000 ? 10_000 : 100_000;
  return Math.ceil(amount / step) * step;
}

// Current month only: which budgets will be passed by the end of the month?
function budgetInsights(month: string, budgets: BudgetPace[], progress: Progress, today: string): Insight[] {
  // A past month is over and a future month has no spending yet: there is nothing to forecast
  if (month !== today.slice(0, 7) || progress.elapsedDays === 0) return [];

  return budgets
    .map((one) => ({ ...one, projected: projectedSpending(one, progress) }))
    .filter((one) => one.projected > one.amount)
    .sort((a, b) => b.projected - b.amount - (a.projected - a.amount))
    .slice(0, MAX_BUDGET_INSIGHTS)
    .map((one) => ({ ...one, projected: roundForecast(one.projected) }))
    .map(({ spent, amount, projected, category }) => ({
      type: "budget-forecast",
      severity: "warning",
      message:
        spent > amount
          ? `You are already over your ${category.name} budget (${money(spent)} of ${money(amount)}).`
          : `At this pace you will spend about ${money(projected)} on ${category.name} by the end of the month, over your ${money(amount)} budget.`,
      code: spent > amount ? "BUDGET_OVER" : "BUDGET_FORECAST",
      params: { spent, budget: amount, projected, category: category.name },
      link: `/budgets?month=${month}`,
    }));
}

// Days without any expense. Only finished days count (see monthProgress).
function noSpendInsight(month: string, days: number, progress: Progress): Insight[] {
  if (progress.completedDays === 0) return [];
  const link = `/reports?tab=calendar&month=${month}`;
  if (days === 0) {
    const message = `You spent money every day so far in ${monthName(month)}. Try a no-spend day.`;
    return [{ type: "no-spend-days", severity: "info", message, code: "NO_SPEND_NONE", params: { month }, link }];
  }
  const message = `You had ${plural(days, "no-spend day")} in ${monthName(month)}.`;
  const severity = days >= GOOD_NO_SPEND_DAYS ? "success" : "info";
  return [{ type: "no-spend-days", severity, message, code: "NO_SPEND_DAYS", params: { count: days, month }, link }];
}

// Savings rate = (income - spent) / income, the part of the income that was kept. The expense of a month includes the money
// set aside for savings goals; that money was kept, so it is taken out here. The sentences say so, because "income minus
// expense" on the same page counts it as an expense and can be below 0.
function savingsInsight(month: string, { income, expense }: Report["totals"], saving: number): Insight[] {
  const spent = expense - saving;
  const say = (severity: Insight["severity"], code: Insight["code"], message: string, params: Insight["params"]): Insight[] => [
    { type: "savings-rate", severity, message, code, params: { month, ...params }, link: `/reports?tab=monthly&month=${month}` },
  ];
  if (income === 0) {
    if (spent <= 0) return [];
    return say("warning", "SAVINGS_NO_INCOME", `You spent ${money(spent)} but recorded no income in ${monthName(month)}.`, { amount: spent });
  }

  const rate = Math.round(((income - spent) / income) * 100);
  if (rate < 0) {
    const message = `You spent ${money(spent - income)} more than you earned in ${monthName(month)}.`;
    return say("warning", "SAVINGS_NEGATIVE", message, { amount: spent - income, rate });
  }
  const kept = `In ${monthName(month)} you kept ${rate}% of your income, savings included.`;
  const params = { rate, target: GOOD_SAVINGS_PERCENT };
  return rate >= GOOD_SAVINGS_PERCENT
    ? say("success", "SAVINGS_GOOD", `Great! ${kept}`, params)
    : say("info", "SAVINGS_LOW", `${kept} Aim for ${GOOD_SAVINGS_PERCENT}% or more.`, params);
}

function largestExpenseInsight(largest: Report["largestExpense"]): Insight[] {
  if (!largest) return [];
  const day = vietnamDay(largest.date);
  const category = String(largest.category?.name ?? "");
  return [{
    type: "largest-expense",
    severity: "info",
    message: `Your largest expense was ${money(largest.amount)} on ${category} (${dayName(day)}).`,
    code: "LARGEST_EXPENSE",
    params: { amount: largest.amount, category, day },
    link: `/transactions?from=${day}&to=${day}`,
  }];
}

// At most 6 insights, warnings first. A month without transactions has none.
// - report, categories, saving: from loadMonth()
// - budgets: the month's budgets, [] when there is nothing to forecast
// - today: "YYYY-MM-DD" in Vietnam time
export function buildInsights(numbers: { month: string; report: Report; categories: CategorySpending[]; saving?: number; budgets: BudgetPace[]; today: string }) {
  const { month, report, categories, saving = 0, budgets, today } = numbers;
  // Nothing was recorded: "31 days without spending" would only be noise. The totals alone do not say so: savings taken
  // back can make up for exactly what was spent.
  if (report.totals.income === 0 && report.totals.expense === 0 && !report.largestExpense) return [];

  const progress = monthProgress(month, today);
  const found = [
    ...budgetInsights(month, budgets, progress, today),
    ...categoryInsights(month, categories),
    ...savingsInsight(month, report.totals, saving),
    ...noSpendInsight(month, report.noSpendDays, progress),
    ...largestExpenseInsight(report.largestExpense),
  ];
  // sort() keeps the order of equal items, so the rules above stay in this order inside a severity
  return found.sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity)).slice(0, MAX_INSIGHTS);
}
