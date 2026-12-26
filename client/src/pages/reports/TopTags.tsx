import { useTranslation } from 'react-i18next';
import type { MonthlyReport } from '../../api/types.ts';
import { formatVnd } from '../../utils/format.ts';
import { formatMonth } from '../../utils/vnDate.ts';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.tsx';
import { SkeletonRows } from '../../components/Skeleton/Skeleton.tsx';
import CardNote from '../dashboard/CardNote.tsx';
import styles from './TopTags.module.css';

// The 5 tags the most was spent on in a month. tags: [{ tag, total, count }] from GET /api/reports/monthly, undefined while it
// loads
export default function TopTags({ month, tags }: { month: string; tags?: MonthlyReport['topTags'] }) {
  const { t } = useTranslation();

  function renderBody() {
    if (!tags) return <SkeletonRows count={3} />;
    if (tags.length === 0) return <CardNote text={t('reports.noTags', { month: formatMonth(month) })} />;
    return (
      <ul className={styles.tags}>
        {tags.map(({ tag, total, count }) => (
          <li key={tag}>
            <span className={styles.tag}>#{tag}</span>
            <span className={styles.count}>{t('transactions.count', { count })}</span>
            <strong>{formatVnd(total)}</strong>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <CollapsibleCard
      id="reports.topTags"
      title={t('reports.topTags')}
      subtitle={t('reports.expenseByTag')}
    >
      {renderBody()}
    </CollapsibleCard>
  );
}
