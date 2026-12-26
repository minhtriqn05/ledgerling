import { useTranslation } from 'react-i18next';
import { formatCompact, formatPercent } from '../../utils/format.js';
import { formatMonth } from '../../utils/vnDate.js';
import CategoryMark from '../../components/CategoryMark/CategoryMark.jsx';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.jsx';
import { CategoryDonut } from './DashboardCharts.jsx';
import { categoryTotalName } from './categoryTotalName.js';
import styles from './CategorySpending.module.css';

// "Spending by category" card: the ring with the total, and next to it a row per category with a bar, its amount and its
// share. expenseByCategory: [{ categoryId, name, color, icon, type, total }] from GET /api/stats/summary, the biggest first.
export default function CategorySpending({ month, expenseByCategory }) {
  const { t } = useTranslation();
  const categories = expenseByCategory.map((c) => ({ ...c, name: categoryTotalName(t, c) }));
  const total = categories.reduce((sum, c) => sum + c.total, 0);
  const [biggest] = categories;

  return (
    <CollapsibleCard
      id="dashboard.spendingByCategory"
      icon="pie"
      tone="sun"
      title={t('dashboard.spendingByCategory')}
      subtitle={formatMonth(month)}
    >
      {categories.length === 0 ? (
        <p className={styles.none}>{t('dashboard.noExpenses', { month: formatMonth(month) })}</p>
      ) : (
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
                <span className={styles.share}>{formatPercent(Math.round((c.total / total) * 100))}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </CollapsibleCard>
  );
}
