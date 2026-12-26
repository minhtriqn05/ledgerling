import { useTranslation } from 'react-i18next';
import { formatCompact, formatShare } from '../../utils/format.js';
import { formatMonth, formatMonthTitle } from '../../utils/vnDate.js';
import CategoryMark from '../../components/CategoryMark/CategoryMark.jsx';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.jsx';
import { SkeletonRows } from '../../components/Skeleton/Skeleton.jsx';
import CategoryDonut from './CategoryDonut.jsx';
import { categoryTotalName } from './categoryTotalName.js';
import styles from './CategorySpending.module.css';

// The ring with the total, and next to it a row per category
function Spending({ expenseByCategory }) {
  const { t } = useTranslation();
  const categories = expenseByCategory.map((c) => ({ ...c, name: categoryTotalName(t, c) }));
  const total = categories.reduce((sum, c) => sum + c.total, 0);
  const [biggest] = categories;

  return (
    <div className={styles.spending}>
      <CategoryDonut data={categories} total={total} />
      <ul className={styles.list}>
        {categories.map((c) => (
          <li key={c.categoryId} style={{ '--tone': c.color }}>
            <span className={styles.name}>
              <CategoryMark category={c} />
              <span>{c.name}</span>
            </span>
            <span className={styles.bar} aria-hidden="true">
              <span style={{ width: `${(c.total / biggest.total) * 100}%` }} />
            </span>
            <span className={styles.amount}>{formatCompact(c.total)}</span>
            <span className={styles.share}>{formatShare(c.total, total)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// "Spending by category" card: the ring with the total, and next to it a row per category with a bar, its amount and its
// share. expenseByCategory: [{ categoryId, name, color, icon, type, total }] from GET /api/stats/summary, the biggest first;
// undefined while it loads.
export default function CategorySpending({ month, expenseByCategory }) {
  const { t } = useTranslation();

  function renderBody() {
    if (!expenseByCategory) return <SkeletonRows count={5} height="50px" />;
    if (expenseByCategory.length === 0) return <p className={styles.none}>{t('dashboard.noExpenses', { month: formatMonth(month) })}</p>;
    return <Spending expenseByCategory={expenseByCategory} />;
  }

  return (
    <CollapsibleCard
      id="dashboard.spendingByCategory"
      icon="pie"
      tone="sun"
      title={t('dashboard.spendingByCategory')}
      subtitle={formatMonthTitle(month)}
    >
      {renderBody()}
    </CollapsibleCard>
  );
}
