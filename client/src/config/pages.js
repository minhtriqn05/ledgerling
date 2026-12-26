import { wakeServer } from '../api/health.js';
import { loadMotion } from '../components/Motion/motionCode.js';
import {
  adminStats, allCategories, allDebts, allGoals, allRules, allWallets, budgetsOf, dashboardOf, insightsOf, notificationsOn, reportOfMonth,
  transfersOn,
} from '../data/queries.js';
import { preload } from '../data/useAnswer.js';
import { questionOf, readFilters } from '../pages/transactions/transactionFilters.js';
import { inAdvance } from '../utils/codeLoading.js';
import { currentMonth } from '../utils/vnDate.js';
import { whenIdle } from '../utils/whenIdle.js';

// What stands around the pages: the sidebar and the top bar of the app, and the story next to the two forms
export const layouts = {
  app: () => import('../components/AppLayout/AppLayout.jsx'),
  forms: () => import('../components/AuthLayout/AuthLayout.jsx'),
};

// The pages of the menu (navItems.js) by their address. load(): downloads the code of the page, which is a file of its own.
// asks(): the questions a page starts with (data/queries.js), exactly as the page itself asks them.
export const pages = {
  '/': { load: () => import('../pages/DashboardPage.jsx'), asks: () => dashboardOf(currentMonth()) },
  '/transactions': {
    load: () => import('../pages/TransactionsPage.jsx'),
    asks: () => [questionOf(readFilters(new URLSearchParams())), allCategories, allWallets],
  },
  '/wallets': { load: () => import('../pages/WalletsPage.jsx'), asks: () => [allWallets, transfersOn(1)] },
  '/reports': {
    load: () => import('../pages/ReportsPage.jsx'),
    asks: () => [reportOfMonth(currentMonth()), insightsOf(currentMonth())],
  },
  '/budgets': { load: () => import('../pages/BudgetsPage.jsx'), asks: () => [budgetsOf(currentMonth()), allCategories] },
  '/savings': { load: () => import('../pages/GoalsPage.jsx'), asks: () => [allGoals, allWallets] },
  '/debts': { load: () => import('../pages/DebtsPage.jsx'), asks: () => [allDebts, allWallets, allCategories] },
  '/recurring': { load: () => import('../pages/RecurringPage.jsx'), asks: () => [allRules, allCategories, allWallets] },
  '/categories': { load: () => import('../pages/CategoriesPage.jsx'), asks: () => [allCategories] },
  '/notifications': { load: () => import('../pages/NotificationsPage.jsx'), asks: () => [notificationsOn(1)] },
  '/settings': { load: () => import('../pages/SettingsPage.jsx'), asks: () => [] },
  '/admin': { load: () => import('../pages/AdminPage.jsx'), asks: () => [adminStats] },
};

// The landing page moves from its first moment, the other pages only once somebody does something
async function loadWelcomePage() {
  const [page] = await Promise.all([import('../pages/WelcomePage.jsx'), loadMotion()]);
  return page;
}

// The pages without the menu that somebody opens first
export const publicPages = {
  '/welcome': { load: loadWelcomePage },
  '/login': { load: () => import('../pages/LoginPage.jsx'), layout: layouts.forms },
  '/register': { load: () => import('../pages/RegisterPage.jsx'), layout: layouts.forms },
};

const loadAll = (...loads) => Promise.all(loads.filter(Boolean).map(inAdvance));

// What a visitor sees first: the landing page at the home address, the login on every other page of the app
function visitorsPage(path) {
  if (path === '/') return publicPages['/welcome'];
  return publicPages[path] ?? (pages[path] && publicPages['/login']);
}

// The code of the page in the address and of what stands around it, before the app draws anything (main.jsx)
export function loadFirstPage(path = window.location.pathname) {
  const first = `/${path.split('/')[1]}`; // /settings/profile is the settings page
  if (!localStorage.getItem('token')) {
    const page = visitorsPage(first);
    return loadAll(page?.load, page?.layout);
  }
  return pages[first] ? loadAll(pages[first].load, layouts.app) : loadAll();
}

// For a visitor who may sign in next: the server wakes up, and the code of the login and of the Dashboard is there by then.
// Returns a function that takes back what has not started yet.
export function getAppReady() {
  wakeServer();
  return whenIdle(() => loadAll(layouts.forms, publicPages['/login'].load, layouts.app, pages['/'].load));
}

// Makes a page ready before it opens: the mouse is on its way to the link
export function getPageReady(path) {
  const { load, asks } = pages[path];
  inAdvance(load);
  preload(asks());
}
