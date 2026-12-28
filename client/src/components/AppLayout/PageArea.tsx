import { Suspense, type ReactNode } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { pageOf } from '../../hooks/useTopOfPage.ts';
import ErrorBoundary from '../ErrorBoundary/ErrorBoundary.tsx';
import LoadingState from '../LoadingState/LoadingState.tsx';
import Page from '../Page/Page.tsx';
import PageHeader from '../PageHeader/PageHeader.tsx';
import type { AppOutlet } from './appOutlet.ts';
import styles from './PageArea.module.css';

// A page that fails leaves the menu alone, and the next page is a new try
function BrokenPage({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <Page
      head={
        <PageHeader title={title} subtitle={text} object="compass">
          {children}
        </PageHeader>
      }
    />
  );
}

// The open page, and what the layout lends to it (appOutlet.ts)
export default function PageArea(lent: AppOutlet) {
  const { pathname } = useLocation();
  return (
    <div key={pageOf(pathname)} className={styles.page}>
      <ErrorBoundary as={BrokenPage}>
        {/* The page is downloaded the first time it opens (see App.tsx); the scene and the menu stay on screen meanwhile */}
        <Suspense
          fallback={
            <Page>
              <LoadingState spacious />
            </Page>
          }
        >
          <Outlet context={lent} />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
