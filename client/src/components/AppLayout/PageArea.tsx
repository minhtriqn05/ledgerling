import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import EmptyState from '../EmptyState/EmptyState.tsx';
import ErrorBoundary from '../ErrorBoundary/ErrorBoundary.tsx';
import LoadingState from '../LoadingState/LoadingState.tsx';
import styles from './PageArea.module.css';

// The sections of Settings share one page: the menu next to them must not move when another one opens
const keyOf = (pathname: string) => (pathname.startsWith('/settings') ? '/settings' : pathname);

// The open page. Another page slides a few pixels into its place and never fades: what was seen before is there at once.
// openQuickAdd: a page gets it with useOutletContext().
export default function PageArea({ openQuickAdd }: { openQuickAdd: () => void }) {
  const { pathname } = useLocation();
  return (
    <div key={keyOf(pathname)} className={styles.page}>
      {/* A page that fails leaves the menu alone, and the next page is a new try */}
      <ErrorBoundary as={EmptyState}>
        {/* The page is downloaded the first time it opens (see App.tsx); the sidebar stays on screen meanwhile */}
        <Suspense fallback={<LoadingState spacious />}>
          <Outlet context={{ openQuickAdd }} />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
