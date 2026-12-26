import { lazy, Suspense } from 'react';
import { Navigate, Routes, Route, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import ProtectedRoute from './components/ProtectedRoute/ProtectedRoute.jsx';
import AdminRoute from './components/AdminRoute/AdminRoute.jsx';
import LoadingState from './components/LoadingState/LoadingState.jsx';
import PreferencesSync from './components/PreferencesSync/PreferencesSync.jsx';
import SkipLink from './components/SkipLink/SkipLink.jsx';
import TopProgress from './components/TopProgress/TopProgress.jsx';
import { layouts, pages, publicPages } from './config/pages.js';
import { useCanonicalLink } from './hooks/useCanonicalLink.js';
import { useDaytime } from './hooks/useDaytime.js';
import { needed } from './utils/codeLoading.js';

// Every page is its own file in the build, downloaded the first time its address opens (code splitting), or a moment before:
// the menu gets a page ready while the mouse is on its way to the link (config/pages.js).
// The first page then loads only its own code, and the Recharts library only comes with the pages that draw charts.
// So are the two layouts: a visitor does not download the sidebar. Each has a <Suspense> around its <Outlet />, so it stays on
// screen while another page is downloading; the one below catches the layouts and the pages outside them.
const page = (load) => lazy(needed(load));
const AppLayout = page(layouts.app);
const AuthLayout = page(layouts.forms);
const DashboardPage = page(pages['/'].load);
const TransactionsPage = page(pages['/transactions'].load);
const CategoriesPage = page(pages['/categories'].load);
const BudgetsPage = page(pages['/budgets'].load);
const RecurringPage = page(pages['/recurring'].load);
const GoalsPage = page(pages['/savings'].load);
const WalletsPage = page(pages['/wallets'].load);
const DebtsPage = page(pages['/debts'].load);
const ReportsPage = page(pages['/reports'].load);
const NotificationsPage = page(pages['/notifications'].load);
const SettingsPage = page(pages['/settings'].load);
const AdminPage = page(pages['/admin'].load);
const AdminUsersPage = page(() => import('./pages/AdminUsersPage.jsx'));
const WelcomePage = page(publicPages['/welcome'].load);
const LoginPage = page(publicPages['/login'].load);
const RegisterPage = page(publicPages['/register'].load);
const StaticPage = page(() => import('./pages/StaticPage.jsx'));
const NotFoundPage = page(() => import('./pages/NotFoundPage.jsx'));

// The savings page ("Tiết kiệm") used to be /goals: an old link or notification still opens it
function GoalsRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/savings${search}`} replace />;
}

export default function App() {
  // Everything below is drawn again when the language or the day changes: amounts, dates and "today" depend on them without
  // asking for them, and the components have forgotten what they had worked out (utils/compilerMemory.js)
  useTranslation();
  useDaytime();
  // The canonical link names the open page (search engines)
  useCanonicalLink();

  return (
    <>
      <SkipLink />
      <TopProgress />
      <PreferencesSync />
      <Suspense fallback={<LoadingState fullScreen />}>
        <Routes>
          {/* The public landing page: for a visitor, "/" leads here (ProtectedRoute); a signed-in user can open it too and sees "Open app" */}
          <Route path="/welcome" element={<WelcomePage />} />

          {/* Short pages of text, open to everybody */}
          <Route path="/about" element={<StaticPage page="about" />} />
          <Route path="/privacy" element={<StaticPage page="privacy" />} />
          <Route path="/terms" element={<StaticPage page="terms" />} />

          {/* Pages without the sidebar */}
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          {/* Pages with the sidebar / top bar. They need a signed-in user. */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/transactions" element={<TransactionsPage />} />
              <Route path="/categories" element={<CategoriesPage />} />
              <Route path="/budgets" element={<BudgetsPage />} />
              <Route path="/recurring" element={<RecurringPage />} />
              <Route path="/savings" element={<GoalsPage />} />
              <Route path="/goals" element={<GoalsRedirect />} />
              <Route path="/debts" element={<DebtsPage />} />
              <Route path="/wallets" element={<WalletsPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              {/* /settings/profile, /settings/security...: the page reads the section from the address */}
              <Route path="/settings/:section?" element={<SettingsPage />} />
              {/* Only for an admin; anybody else is sent to the Dashboard */}
              <Route element={<AdminRoute />}>
                <Route path="/admin" element={<AdminPage />} />
                <Route path="/admin/users" element={<AdminUsersPage />} />
              </Route>
            </Route>
          </Route>

          {/* Any other address */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </>
  );
}
