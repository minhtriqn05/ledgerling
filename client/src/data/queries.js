import { getAdminStats, getAdminUsers } from '../api/admin.js';
import { getBudgets } from '../api/budgets.js';
import { getCategories } from '../api/categories.js';
import { getDebt, getDebts } from '../api/debts.js';
import { getGoal, getGoals } from '../api/goals.js';
import { getNotifications, getUnreadCount } from '../api/notifications.js';
import { getRecurringRules } from '../api/recurring.js';
import { getInsights, getMonthlyReport, getYearlyReport } from '../api/reports.js';
import { getDaily, getSummary } from '../api/stats.js';
import { getTags } from '../api/tags.js';
import { getTemplates } from '../api/templates.js';
import { getRecentTransactions, getTransactions } from '../api/transactions.js';
import { getTransfers, getWallets } from '../api/wallets.js';
import { GOOD_ALONE_MS } from './queryClient.js';

// Every question the pages ask the API. key: its place among the kept answers, so two parts of a page with the same key
// share one request; its first part says what the answer shows (changes.js). load(): asks it.

export const summaryOf = (month) => ({ key: ['summary', month], load: () => getSummary(month) });
export const dailyOf = (month) => ({ key: ['daily', month], load: () => getDaily(month) });
export const insightsOf = (month) => ({ key: ['insights', month], load: () => getInsights(month) });
export const budgetsOf = (month) => ({ key: ['budgets', month], load: () => getBudgets(month) });

// filters: those of getTransactions. A search is not worth keeping.
export const transactionsWith = (filters) => ({
  key: ['transactions', filters],
  load: () => getTransactions(filters),
  passing: Boolean(filters.q),
});
// The newest of a month, for the Dashboard: a list like the others, so a saved transaction shows in it at once
const RECENT = 5;
export const recentOf = (month) => ({
  key: ['transactions', { month, limit: RECENT }],
  load: () => getRecentTransactions(month, RECENT),
});

// The transfers and the notifications come in pages
const PER_PAGE = 10;
export const allWallets = { key: ['wallets'], load: () => getWallets() };
export const transfersOn = (page) => ({ key: ['transfers', page], load: () => getTransfers({ page, limit: PER_PAGE }) });
export const allCategories = { key: ['categories'], load: () => getCategories() };
export const allTemplates = { key: ['templates'], load: () => getTemplates() };
export const allTags = { key: ['tags'], load: () => getTags() };

export const allGoals = { key: ['goals'], load: () => getGoals() };
export const historyOfGoal = (id) => ({ key: ['goalHistory', id], load: () => getGoal(id) });
export const allDebts = { key: ['debts'], load: () => getDebts() };
export const historyOfDebt = (id) => ({ key: ['debtHistory', id], load: () => getDebt(id) });
export const allRules = { key: ['recurring'], load: () => getRecurringRules() };

// What the Dashboard shows: one request (api/together.js)
export const dashboardOf = (month) => [
  summaryOf(month),
  dailyOf(month),
  insightsOf(month),
  budgetsOf(month),
  recentOf(month),
  allWallets,
  allGoals,
  allDebts,
];

export const reportOfMonth = (month) => ({ key: ['reports', month], load: () => getMonthlyReport(month) });
export const reportOfYear = (year) => ({ key: ['reports', year], load: () => getYearlyReport(year) });

// The number on the bell came along with the answer about the session (context/AuthContext.jsx): opening the bell asks nothing
export const unreadCount = { key: ['unread'], load: () => getUnreadCount(), askOnOpen: false };
// options: those of getNotifications
const notificationsWith = (options) => ({ key: ['notifications', options], load: () => getNotifications(options) });
export const notificationsOn = (page, unread = false) => notificationsWith({ page, limit: PER_PAGE, unread });
// The dropdown of the bell shows these; the page shows all of them
export const newestNotifications = notificationsWith({ limit: 8 });

// About other people. Nobody tells this device when they change something.
const ofOthers = { passing: true, goodFor: GOOD_ALONE_MS };
export const adminStats = { key: ['admin', 'stats'], load: () => getAdminStats(), ...ofOthers };
export const adminUsers = (options) => ({ key: ['admin', 'users', options], load: () => getAdminUsers(options), ...ofOthers });
