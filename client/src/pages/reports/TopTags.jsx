import { useTranslation } from 'react-i18next';
import { formatVnd } from '../../utils/format.js';
import { formatMonth } from '../../utils/vnDate.js';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.jsx';
import { SkeletonRows } from '../../components/Skeleton/Skeleton.jsx';
import CardNote from '../dashboard/CardNote.jsx';
import styles from './TopTags.module.css';

// The 5 tags the most was spent on in a month. tags: [{ tag, total, count }] from GET /api/reports/monthly, undefined while it
// loads
export default function TopTags({ month, tags }) {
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
      icon="categories"
      tone="periwinkle"
      title={t('reports.topTags')}
      subtitle={t('reports.expenseByTag')}
    >
      {renderBody()}
    </CollapsibleCard>
  );
}
