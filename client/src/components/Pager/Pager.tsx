import { useTranslation } from 'react-i18next';
import type { MetaOf } from '../../api/types.ts';
import IconButton from '../IconButton/IconButton.tsx';
import styles from './Pager.module.css';

interface PagerProps {
  meta: Partial<Pick<MetaOf<'GET /transactions'>, 'page' | 'total' | 'totalPages'>>;
  onPage: (page: number) => void;
  countKey?: string;
}

// Two round buttons with "Page 2 of 5 · 47 transactions" between them. A list of one page has only the number.
// meta is { page, limit, total, totalPages } from the API; onPage(number) is called with the page to load.
// countKey is the (plural) translation key of the total, with {{count}}.
export default function Pager({ meta, onPage, countKey = 'transactions.count' }: PagerProps) {
  const { t } = useTranslation();
  const { page = 1, total = 0, totalPages = 1 } = meta;
  const count = t(countKey, { count: total });
  if (totalPages <= 1) return <p className={styles.pager}>{count}</p>;

  return (
    <nav className={styles.pager} aria-label={t('pager.label')}>
      <IconButton filled icon="chevronLeft" label={t('pager.previous')} disabled={page <= 1} onClick={() => onPage(page - 1)} />
      <span aria-live="polite">
        <b>{t('pager.page', { page, total: totalPages })}</b> · {count}
      </span>
      <IconButton filled icon="chevronRight" label={t('pager.next')} disabled={page >= totalPages} onClick={() => onPage(page + 1)} />
    </nav>
  );
}
