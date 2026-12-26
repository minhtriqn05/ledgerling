import { useTranslation } from 'react-i18next';
import type { MetaOf } from '../../api/types.ts';
import Icon from '../Icon.tsx';
import styles from './Pager.module.css';

// "47 transactions" on the left, "Previous · Page 2 of 5 · Next" on the right. A list of one page has only the number.
// meta is { page, limit, total, totalPages } from the API; onPage(number) is called with the page to load.
// countKey is the (plural) translation key of the total on the left, with {{count}}.
interface PagerProps {
  meta: Partial<Pick<MetaOf<'GET /transactions'>, 'page' | 'total' | 'totalPages'>>;
  onPage: (page: number) => void;
  countKey?: string;
}

export default function Pager({ meta, onPage, countKey = 'transactions.count' }: PagerProps) {
  const { t } = useTranslation();
  const { page = 1, total = 0, totalPages = 1 } = meta;

  return (
    <div className={styles.pager}>
      <span className={styles.total}>
        {t(countKey, { count: total })}
      </span>
      {totalPages > 1 && (
        <nav className={styles.pages} aria-label={t('pager.label')}>
          <button type="button" className={styles.pageButton} disabled={page <= 1} onClick={() => onPage(page - 1)}>
            <Icon name="chevronLeft" size={16} />
            {t('pager.previous')}
          </button>
          <span className={styles.current} aria-live="polite">
            {t('pager.page', { page, total: totalPages })}
          </span>
          <button type="button" className={styles.pageButton} disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
            {t('pager.next')}
            <Icon name="chevronRight" size={16} />
          </button>
        </nav>
      )}
    </div>
  );
}
