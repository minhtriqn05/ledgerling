import { lazy, Suspense } from 'react';
import { Navigate, Routes, Route, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import AppLayout from './components/AppLayout/AppLayout.jsx';
import AuthLayout from './components/AuthLayout/AuthLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute/ProtectedRoute.jsx';
import AdminRoute from './components/AdminRoute/AdminRoute.jsx';
import LoadingState from './components/LoadingState/LoadingState.jsx';
import PreferencesSync from './components/PreferencesSync/PreferencesSync.jsx';
import SkipLink from './components/SkipLink/SkipLink.jsx';
import TopProgress from './components/TopProgress/TopProgress.jsx';
import { useCanonicalLink } from './hooks/useCanonicalLink.js';

// Every page is its own file in the build, downloaded the first time its address opens (code splitting).
// The first page then loads only its own code, and the Recharts library only comes with the pages that draw charts.
// The layouts above stay in the main file: they are on screen while a page is still downloading.
// Each layout has a <Suspense> around its <Outlet />, and the one below catches the pages outside the layouts.
const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx'));
const TransactionsPage = lazy(() => import('./pages/TransactionsPage.jsx'));
const CategoriesPage = lazy(() => import('./pages/CategoriesPage.jsx'));
const BudgetsPage = lazy(() => import('./pages/BudgetsPage.jsx'));
const RecurringPage = lazy(() => import('./pages/RecurringPage.jsx'));
const GoalsPage = lazy(() => import('./pages/GoalsPage.jsx'));
const WalletsPage = lazy(() => import('./pages/WalletsPage.jsx'));
const DebtsPage = lazy(() => import('./pages/DebtsPage.jsx'));
const ReportsPage = lazy(() => import('./pages/ReportsPage.jsx'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage.jsx'));
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx'));
const AdminPage = lazy(() => import('./pages/AdminPage.jsx'));
const AdminUsersPage = lazy(() => import('./pages/AdminUsersPage.jsx'));
const WelcomePage = lazy(() => import('./pages/WelcomePage.jsx'));
const StaticPage = lazy(() => import('./pages/StaticPage.jsx'));
const LoginPage = lazy(() => import('./pages/LoginPage.jsx'));
const RegisterPage = lazy(() => import('./pages/RegisterPage.jsx'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage.jsx'));

// The savings page ("Tiết kiệm") used to be /goals: an old link or notification still opens it
function GoalsRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/savings${search}`} replace />;
}

export default function App() {
  // Subscribes to the language, so everything below renders again when it changes
  useTranslation();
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
