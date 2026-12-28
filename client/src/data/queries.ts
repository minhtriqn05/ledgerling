import { getAdminLog, getAdminSite, getAdminStats, getAdminUsers, type AdminUsersOptions } from '../api/admin.ts';
import { getBudgets } from '../api/budgets.ts';
import { getCategories } from '../api/categories.ts';
import { getDebt, getDebts } from '../api/debts.ts';
import { getGoal, getGoals } from '../api/goals.ts';
import { getNotifications, getUnreadCount, type NotificationsOptions } from '../api/notifications.ts';
import { getRecurringRules } from '../api/recurring.ts';
import { getInsights, getMonthlyReport, getYearlyReport } from '../api/reports.ts';
import { getDaily, getSummary } from '../api/stats.ts';
import { getTags } from '../api/tags.ts';
import { getTemplates } from '../api/templates.ts';
import { getRecentTransactions, getTransactions, type TransactionFilters } from '../api/transactions.ts';
import { getTransfers, getWallets } from '../api/wallets.ts';
import { GOOD_ALONE_MS } from './queryClient.ts';
import type { Question } from './useAnswer.ts';

// Every question the pages ask the API. key: its place among the kept answers, so two parts of a page with the same key
// share one request; its first part says what the answer shows (changes.ts). load(): asks it.

export const summaryOf = (month: string) => ({ key: ['summary', month], load: () => getSummary(month) });
export const dailyOf = (month: string) => ({ key: ['daily', month], load: () => getDaily(month) });
export const insightsOf = (month: string) => ({ key: ['insights', month], load: () => getInsights(month) });
export const budgetsOf = (month: string) => ({ key: ['budgets', month], load: () => getBudgets(month) });

// filters: those of getTransactions. A search is not worth keeping.
export const transactionsWith = (filters: TransactionFilters) => ({
  key: ['transactions', filters],
  load: () => getTransactions(filters),
  passing: Boolean(filters.q),
});
// The newest of a month, for the Dashboard: a list like the others, so a saved transaction shows in it at once
const RECENT = 8;
export const recentOf = (month: string) => ({
  key: ['transactions', { month, limit: RECENT }],
  load: () => getRecentTransactions(month, RECENT),
});

// The newest of all months: with a first day the API does not take this month
const LATEST = { from: '2000-01-01', limit: 6 };
export const latestTransactions = { key: ['transactions', LATEST], load: () => getTransactions(LATEST) };

// The transfers and the notifications come in pages
const PER_PAGE = 10;
export const allWallets = { key: ['wallets'], load: () => getWallets() };
export const transfersOn = (page: number) => ({ key: ['transfers', page], load: () => getTransfers({ page, limit: PER_PAGE }) });
export const allCategories = { key: ['categories'], load: () => getCategories() };
export const allTemplates = { key: ['templates'], load: () => getTemplates() };
export const allTags = { key: ['tags'], load: () => getTags() };

export const allGoals = { key: ['goals'], load: () => getGoals() };
export const historyOfGoal = (id: string) => ({ key: ['goalHistory', id], load: () => getGoal(id) });
export const allDebts = { key: ['debts'], load: () => getDebts() };
export const historyOfDebt = (id: string) => ({ key: ['debtHistory', id], load: () => getDebt(id) });
export const allRules = { key: ['recurring'], load: () => getRecurringRules() };

// What the Dashboard shows: one request (api/together.ts)
export const dashboardOf = (month: string): Question<unknown>[] => [
  summaryOf(month),
  dailyOf(month),
  insightsOf(month),
  budgetsOf(month),
  recentOf(month),
  allWallets,
  allGoals,
  allDebts,
];

export const reportOfMonth = (month: string) => ({ key: ['reports', month], load: () => getMonthlyReport(month) });
export const reportOfYear = (year: number | string) => ({ key: ['reports', year], load: () => getYearlyReport(year) });

// The number on the bell came along with the answer about the session (context/AuthContext.tsx): opening the bell asks nothing
export const unreadCount = { key: ['unread'], load: () => getUnreadCount(), askOnOpen: false };
// options: those of getNotifications
const notificationsWith = (options: NotificationsOptions) => ({ key: ['notifications', options], load: () => getNotifications(options) });
export const notificationsOn = (page: number, unread = false) => notificationsWith({ page, limit: PER_PAGE, unread });

// About other people. Nobody tells this device when they change something.
const ofOthers = { passing: true, goodFor: GOOD_ALONE_MS };
export const adminStats = { key: ['admin', 'stats'], load: () => getAdminStats(), ...ofOthers };
export const adminUsers = (options: AdminUsersOptions) => ({ key: ['admin', 'users', options], load: () => getAdminUsers(options), ...ofOthers });
export const adminSite = { key: ['admin', 'site'], load: () => getAdminSite(), ...ofOthers };
export const adminLogOn = (page: number) => ({ key: ['admin', 'log', page], load: () => getAdminLog(page), ...ofOthers });
