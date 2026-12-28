import { lazy, Suspense, type ComponentType } from 'react';
import { Navigate, Outlet, Routes, Route, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import ProtectedRoute from './components/ProtectedRoute/ProtectedRoute.tsx';
import AdminRoute from './components/AdminRoute/AdminRoute.tsx';
import LoadingState from './components/LoadingState/LoadingState.tsx';
import PageAnnouncer from './components/PageAnnouncer/PageAnnouncer.tsx';
import PreferencesSync from './components/PreferencesSync/PreferencesSync.tsx';
import SkipLink from './components/SkipLink/SkipLink.tsx';
import TopProgress from './components/TopProgress/TopProgress.tsx';
import { useAuth } from './context/AuthContext.tsx';
import { layouts, pages, publicPages, withTexts } from './config/pages.ts';
import { useCanonicalLink } from './hooks/useCanonicalLink.ts';
import { useDaytime } from './hooks/useDaytime.ts';
import { useTopOfPage } from './hooks/useTopOfPage.ts';
import { needed } from './utils/codeLoading.ts';

// Every page is its own file in the build, downloaded the first time its address opens (code splitting), or a moment before:
// the menu gets a page ready while the mouse is on its way to the link (config/pages.ts).
// The first page then loads only its own code.
// So are the two layouts: a visitor does not download the menu. Each has a <Suspense> around its <Outlet />, so it stays on
// screen while another page is downloading; the one below catches the layouts and the pages outside them.
const page = <Props extends object>(load: () => Promise<{ default: ComponentType<Props> }>) => lazy(needed(load));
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
const WelcomePage = page(publicPages['/welcome'].load);
const LoginPage = page(publicPages['/login'].load);
const RegisterPage = page(publicPages['/register'].load);
const ForgotPasswordPage = page(publicPages['/forgot-password'].load);
const ResetPasswordPage = page(publicPages['/reset-password'].load);
const StaticPage = page(() => withTexts('welcome', import('./pages/StaticPage.tsx')));
const NotFoundPage = page(() => import('./pages/NotFoundPage.tsx'));
// Every shared component in every state. The build of the live app does not have it: Vite writes the condition in as a constant.
const ShowcasePage = import.meta.env.DEV || import.meta.env.VITE_SHOWCASE ? page(() => withTexts('app', import('./pages/ShowcasePage.tsx'))) : null;

// The savings page ("Tiết kiệm") used to be /goals: an old link or notification still opens it
function GoalsRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/savings${search}`} replace />;
}

// Somebody who is signed in keeps the menu, wherever they have gone
function LostLayout() {
  const { user } = useAuth();
  return user ? <AppLayout /> : <Outlet />;
}

export default function App() {
  // Everything below is drawn again when the language or the day changes: amounts, dates and "today" depend on them without
  // asking for them, and the components have forgotten what they had worked out (utils/compilerMemory.ts)
  useTranslation();
  useDaytime();
  // The canonical link names the open page (search engines)
  useCanonicalLink();
  useTopOfPage();

  return (
    <>
      <SkipLink />
      <PageAnnouncer />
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

          {ShowcasePage && <Route path="/showcase" element={<ShowcasePage />} />}

          {/* Pages in front of the app */}
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
          </Route>

          {/* Pages with the menu. They need a signed-in user. */}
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
                {/* The accounts had a page of their own before */}
                <Route path="/admin/users" element={<Navigate to="/admin" replace />} />
              </Route>
            </Route>
          </Route>

          {/* Any other address */}
          <Route element={<LostLayout />}>
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  );
}
