import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import EmptyState from '../EmptyState/EmptyState.jsx';
import ErrorBoundary from '../ErrorBoundary/ErrorBoundary.jsx';
import LoadingState from '../LoadingState/LoadingState.jsx';
import styles from './PageArea.module.css';

// The sections of Settings share one page: the menu next to them must not move when another one opens
const keyOf = (pathname) => (pathname.startsWith('/settings') ? '/settings' : pathname);

// The open page. Another page slides a few pixels into its place and never fades: what was seen before is there at once.
// openQuickAdd: a page gets it with useOutletContext().
export default function PageArea({ openQuickAdd }) {
  const { pathname } = useLocation();
  return (
    <div key={keyOf(pathname)} className={styles.page}>
      {/* A page that fails leaves the menu alone, and the next page is a new try */}
      <ErrorBoundary as={EmptyState}>
        {/* The page is downloaded the first time it opens (see App.jsx); the sidebar stays on screen meanwhile */}
        <Suspense fallback={<LoadingState spacious />}>
          <Outlet context={{ openQuickAdd }} />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
