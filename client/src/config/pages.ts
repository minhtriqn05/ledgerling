import type { ComponentType } from 'react';
import { wakeServer } from '../api/health.ts';
import { loadMotion } from '../components/Motion/motionCode.ts';
import {
  adminStats, adminUsers, allCategories, allDebts, allGoals, allRules, allWallets, budgetsOf, dashboardOf, insightsOf, latestTransactions, notificationsOn, reportOfMonth,
  summaryOf,
} from '../data/queries.ts';
import { preload, type Question } from '../data/useAnswer.ts';
import { loadTexts, type TextPart } from '../i18n/index.ts';
import { questionOf, readFilters } from '../pages/transactions/transactionFilters.ts';
import { inAdvance } from '../utils/codeLoading.ts';
import { currentMonth } from '../utils/vnDate.ts';
import { whenIdle } from '../utils/whenIdle.ts';

// The code of a page together with the texts it needs (i18n/index.ts)
export async function withTexts<Code>(part: TextPart, code: Promise<Code>) {
  const [loaded] = await Promise.all([code, loadTexts(part)]);
  return loaded;
}

// What stands around the pages: the menu of the app, and the view next to the two forms
export const layouts = {
  app: () => withTexts('app', import('../components/AppLayout/AppLayout.tsx')),
  forms: () => import('../components/AuthLayout/AuthLayout.tsx'),
};

// The pages of the menu (navItems.ts) by their address. load(): downloads the code of the page, which is a file of its own.
// asks(): the questions a page starts with (data/queries.ts), exactly as the page itself asks them. query: what the address says
// after its question mark.
type Load = () => Promise<unknown>;
interface MenuPage {
  load: () => Promise<{ default: ComponentType }>;
  asks: (query: URLSearchParams) => Question<unknown>[];
}
interface PublicPage {
  load: () => Promise<{ default: ComponentType }>;
  layout?: Load;
}
export const pages = {
  '/': { load: () => import('../pages/DashboardPage.tsx'), asks: () => dashboardOf(currentMonth()) },
  '/transactions': {
    load: () => import('../pages/TransactionsPage.tsx'),
    asks: (query) => {
      const filters = readFilters(query);
      return [questionOf(filters), summaryOf(filters.month)];
    },
  },
  '/wallets': { load: () => import('../pages/WalletsPage.tsx'), asks: () => [allWallets, latestTransactions] },
  '/reports': {
    load: () => import('../pages/ReportsPage.tsx'),
    asks: () => [reportOfMonth(currentMonth()), insightsOf(currentMonth()), summaryOf(currentMonth())],
  },
  '/budgets': { load: () => import('../pages/BudgetsPage.tsx'), asks: () => [budgetsOf(currentMonth()), allCategories] },
  '/savings': { load: () => import('../pages/GoalsPage.tsx'), asks: () => [allGoals, allWallets] },
  '/debts': { load: () => import('../pages/DebtsPage.tsx'), asks: () => [allDebts, allWallets, allCategories] },
  '/recurring': { load: () => import('../pages/RecurringPage.tsx'), asks: () => [allRules, allCategories, allWallets] },
  '/categories': { load: () => import('../pages/CategoriesPage.tsx'), asks: () => [allCategories] },
  '/notifications': { load: () => import('../pages/NotificationsPage.tsx'), asks: () => [notificationsOn(1)] },
  // The links to the legal pages stand there, with the words of the public pages
  '/settings': { load: () => withTexts('welcome', import('../pages/SettingsPage.tsx')), asks: () => [] },
  '/admin': { load: () => withTexts('admin', import('../pages/AdminPage.tsx')), asks: () => [adminStats, adminUsers({ q: '', page: 1 })] },
} satisfies Record<string, MenuPage>;

// The landing page moves from its first moment, the other pages only once somebody does something
async function loadWelcomePage() {
  const [page] = await Promise.all([withTexts('welcome', import('../pages/WelcomePage.tsx')), loadMotion()]);
  return page;
}

// The pages without the menu that somebody opens first
export const publicPages = {
  '/welcome': { load: loadWelcomePage },
  '/login': { load: () => import('../pages/LoginPage.tsx'), layout: layouts.forms },
  '/register': { load: () => import('../pages/RegisterPage.tsx'), layout: layouts.forms },
  '/forgot-password': { load: () => import('../pages/ForgotPasswordPage.tsx'), layout: layouts.forms },
  '/reset-password': { load: () => import('../pages/ResetPasswordPage.tsx'), layout: layouts.forms },
} satisfies Record<string, PublicPage>;

const pageAt = (path: string): MenuPage | undefined => (pages as Record<string, MenuPage>)[path];

const loadAll = (...loads: (Load | undefined)[]) => Promise.all(loads.filter((load) => load !== undefined).map(inAdvance));

// What a visitor sees first: the landing page at the home address, the login on every other page of the app
function visitorsPage(path: string): PublicPage | undefined {
  if (path === '/') return publicPages['/welcome'];
  return (publicPages as Record<string, PublicPage>)[path] ?? (pageAt(path) && publicPages['/login']);
}

// The code of the page in the address and of what stands around it, before the app draws anything (main.tsx)
export function loadFirstPage(path = window.location.pathname) {
  const first = `/${path.split('/')[1]}`; // /settings/profile is the settings page
  if (!localStorage.getItem('token')) {
    const page = visitorsPage(first);
    return loadAll(page?.load, page?.layout);
  }
  const page = pageAt(first);
  return page ? loadAll(page.load, layouts.app) : loadAll();
}

// For a visitor who may sign in next: the server wakes up, and the code of the login and of the Dashboard is there by then.
// Returns a function that takes back what has not started yet.
export function getAppReady() {
  void wakeServer();
  return whenIdle(() => loadAll(layouts.forms, publicPages['/login'].load, layouts.app, pages['/'].load));
}

// Makes a page ready before it opens: the mouse is on its way to the link. to: its address, "/transactions?month=2026-10"
// The promise ends with its code.
export function getPageReady(to: string) {
  const [path = '', query] = to.split('?');
  const page = pageAt(path);
  if (!page) return undefined;
  preload(page.asks(new URLSearchParams(query)));
  return inAdvance(page.load);
}
