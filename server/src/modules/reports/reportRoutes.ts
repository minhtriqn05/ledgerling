import { get, type RouteGroup } from "../../core/http/route.ts";
import { getInsights } from "./insightService.ts";
import { Daily, InsightList, MonthlyReport, Summary, YearlyReport, monthAndCurrency, yearAndCurrency } from "./reportSchema.ts";
import { getMonthlyReport, getYearlyReport } from "./reportService.ts";
import { getDaily, getSummary } from "./statsService.ts";

const FIRST = "First creates the transactions of my recurring rules that are due up to today (see the Recurring tag).";
const WRONG_MONTH = ["MONTH_INVALID", "CURRENCY_INVALID"] as const;

export const statsRoutes: RouteGroup = {
  path: "/stats",
  tag: "Stats",
  description: "The numbers of the dashboard",
  access: "user",
  routes: [
    get(
      "/summary",
      {
        summary: "Dashboard numbers of a month (totals, expense per category, last 6 months)",
        description: `${FIRST} balance = totalIncome - totalExpense of the month.`,
        query: monthAndCurrency,
        answer: Summary,
        errors: WRONG_MONTH,
      },
      ({ userId, query }) => getSummary(userId, query)
    ),
    get(
      "/daily",
      {
        summary: "The expense of every day of a month, split into what was spent and what was set aside (the daily chart)",
        description: `${FIRST} Every day of the month is there, the 1st first, a day without expenses with 0. The transactions of one day are GET /transactions?from=&to=.`,
        query: monthAndCurrency,
        answer: Daily,
        errors: WRONG_MONTH,
      },
      ({ userId, query }) => getDaily(userId, query)
    ),
  ],
};

export const reportRoutes: RouteGroup = {
  path: "/reports",
  tag: "Reports",
  description: "A month or a year in numbers",
  access: "user",
  routes: [
    get(
      "/monthly",
      {
        summary: "Report of one month, compared with the same days of the month before",
        description: `${FIRST} Every day and month is read in Vietnam time (UTC+7), so an expense at 23:30 on the last day of a month counts in that month and on that day.

A month that is still running is compared with the same days of the month before: 1-15 October with 1-15 September. From its last day on, a month is compared with the whole month before.`,
        query: monthAndCurrency,
        answer: MonthlyReport,
        errors: WRONG_MONTH,
      },
      ({ userId, query }) => getMonthlyReport(userId, query)
    ),
    get(
      "/yearly",
      {
        summary: "Income and expense of the 12 months of a year",
        description: FIRST,
        query: yearAndCurrency,
        answer: YearlyReport,
        errors: ["VALIDATION_ERROR", "CURRENCY_INVALID"],
      },
      ({ userId, query }) => getYearlyReport(userId, query)
    ),
  ],
};

export const insightRoutes: RouteGroup = {
  path: "/insights",
  tag: "Insights",
  description: "Tips about a month, built from simple rules",
  access: "user",
  routes: [
    get(
      "/",
      {
        summary: "Up to 6 tips about a month, built from simple rules (no AI)",
        description: `${FIRST} The rules:
- \`category-up\` (warning) / \`category-down\` (success): the category whose spending changed the most in money from the same days of last month, when it changed by 20% or more (those days must be above 0).
- \`budget-forecast\` (warning, current month only, VND only): at the pace of spending so far a budget will be passed. What recurring rules paid and the largest other expense count once, like a rent; only the rest goes on (rest / days passed * days in the month). It needs expenses on 3 days or more. The amount is rounded up to 10,000 (from 10,000,000 on to 100,000). A budget that is used up already is always there. At most 2 budgets.
- \`no-spend-days\`: finished days without an expense (success from 5 days, otherwise info).
- \`savings-rate\`: (income - spent) / income, where money set aside for savings goals is not spent. 20% or more is success, 0-19% info, below 0 or no income warning.
- \`largest-expense\` (info): the biggest single expense, linked to its day.

The list is sorted warning, success, info. A month without transactions has no insights.`,
        query: monthAndCurrency,
        answer: InsightList,
        errors: WRONG_MONTH,
      },
      ({ userId, query }) => getInsights(userId, query)
    ),
  ],
};
