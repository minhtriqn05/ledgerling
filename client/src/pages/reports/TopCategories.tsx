import { useTranslation } from 'react-i18next';
import type { MonthlyReport } from '../../api/types.ts';
import { formatPercent, formatVnd } from '../../utils/format.ts';
import { formatMonth } from '../../utils/vnDate.ts';
import CategoryMark from '../../components/CategoryMark/CategoryMark.tsx';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.tsx';
import { SkeletonRows } from '../../components/Skeleton/Skeleton.tsx';
import CardNote from '../dashboard/CardNote.tsx';
import { categoryTotalName } from '../dashboard/categoryTotalName.ts';
import ChangeBadge from './ChangeBadge.tsx';
import ReportTable from './ReportTable.tsx';
import styles from './TopCategories.module.css';

// One row per category: its total, its share and the change from the same period last month
function CategoryTable({ categories }: { categories: MonthlyReport['topCategories'] }) {
  const { t } = useTranslation();

  return (
    <ReportTable label={t('reports.topCategories')}>
      <thead>
        <tr>
          <th scope="col">{t('common.category')}</th>
          <th scope="col">{t('reports.spent')}</th>
          <th scope="col" className={styles.share}>{t('reports.share')}</th>
          <th scope="col">{t('reports.change')}</th>
        </tr>
      </thead>
      <tbody>
        {categories.map((c) => (
          <tr key={c.categoryId}>
            <th scope="row">
              <span className={styles.name}>
                <CategoryMark category={c} />
                <span>{categoryTotalName(t, c)}</span>
              </span>
            </th>
            <td>{formatVnd(c.total)}</td>
            <td className={styles.share}>{formatPercent(c.percent)}</td>
            <td>
              <ChangeBadge change={c.changePercent} kind={c.type === 'saving' ? 'saving' : 'expense'} />
            </td>
          </tr>
        ))}
      </tbody>
    </ReportTable>
  );
}

// The 5 categories the most was spent on in a month. categories: [{ categoryId, name, color, icon, type, total, percent,
// changePercent }] from GET /api/reports/monthly, undefined while it loads
export default function TopCategories({ month, categories }: { month: string; categories?: MonthlyReport['topCategories'] }) {
  const { t } = useTranslation();

  function renderBody() {
    if (!categories) return <SkeletonRows count={5} height="50px" />;
    if (categories.length === 0) return <CardNote text={t('dashboard.noExpenses', { month: formatMonth(month) })} />;
    return <CategoryTable categories={categories} />;
  }

  return (
    <CollapsibleCard
      id="reports.topCategories"
      title={t('reports.topCategories')}
      subtitle={t('reports.whereMoneyWent')}
    >
      {renderBody()}
    </CollapsibleCard>
  );
}
