import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { CategorySummary } from '../../api/types.ts';
import { formatShare, formatVnd } from '../../utils/format.ts';
import CategoryMark from '../CategoryMark/CategoryMark.tsx';
import styles from './CategoryBars.module.css';

interface CategoryTotal extends Pick<CategorySummary, 'name' | 'icon'> {
  categoryId: string;
  total: number;
  previous?: number; // of the same days of the month before. Left out: it is not compared.
}

// "120,000 ₫ more than the same period last month", so nobody has to work it out
function Compared({ total, previous }: { total: number; previous: number }) {
  const { t } = useTranslation();
  if (previous === 0) return <span>{t('categoryBars.notBefore')}</span>;
  if (total === previous) return <span>{t('categoryBars.same')}</span>;
  return <span>{t(total > previous ? 'categoryBars.more' : 'categoryBars.less', { amount: formatVnd(Math.abs(total - previous)) })}</span>;
}

interface CategoryBarsProps {
  totals: CategoryTotal[]; // the largest one first
  spent: number; // what all categories have together
  month: string;
}

// What was spent on each category, as bars next to each other's length. A press on one shows its transactions.
export default function CategoryBars({ totals, spent, month }: CategoryBarsProps) {
  const { t } = useTranslation();
  const largest = totals[0]?.total ?? 1;
  return (
    <ul className={styles.list}>
      {totals.map(({ categoryId, name, icon, total, previous }, index) => (
        <li key={categoryId}>
          <Link to={`/transactions?month=${month}&kind=expense&category=${categoryId}`} data-testid="category-total">
            <CategoryMark category={{ name, icon }} size={44} />
            <span className={styles.line}>
              <b>{name}</b> <b>{formatVnd(total)}</b>
            </span>
            <span className={styles.track} aria-hidden="true">
              <i style={{ width: `${(total / largest) * 100}%`, '--turn': index }} />
            </span>
            <small>
              <span>{t('categoryBars.share', { percent: formatShare(total, spent) })}</span>
              {previous !== undefined && (
                <>
                  , <Compared total={total} previous={previous} />
                </>
              )}
            </small>
          </Link>
        </li>
      ))}
    </ul>
  );
}
