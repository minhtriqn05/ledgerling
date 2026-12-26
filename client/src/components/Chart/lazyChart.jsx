import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { needed } from '../../utils/codeLoading.js';
import ErrorBoundary from '../ErrorBoundary/ErrorBoundary.jsx';
import styles from './lazyChart.module.css';

function MissingChart() {
  const { t } = useTranslation();
  return <p className={styles.missing}>{t('common.chartFailed')}</p>;
}

// A chart whose code is a file of its own: the library that draws it is as heavy as the rest of the page. Its card keeps the
// room and has the numbers at once, the drawing follows a moment later.
// When the code cannot be downloaded only the drawing is missing, and its room says so. The page is loaded again by itself as
// soon as there is a network (utils/codeReload.js).
export function lazyChart(load) {
  const Chart = lazy(needed(load));

  return function LazyChart(props) {
    return (
      <ErrorBoundary as={MissingChart}>
        <Suspense fallback={null}>
          <Chart {...props} />
        </Suspense>
      </ErrorBoundary>
    );
  };
}
