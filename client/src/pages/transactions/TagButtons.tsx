import { useTranslation } from 'react-i18next';
import styles from './TransactionRow.module.css';

// The tags of a transaction in its row: a press filters the list by that tag
export default function TagButtons({ tags = [], onTagClick }: { tags?: string[]; onTagClick: (tag: string) => void }) {
  const { t } = useTranslation();
  return tags.map((tag) => (
    <button key={tag} type="button" className={styles.tag} aria-label={t('transactions.filterByTag', { tag })} onClick={() => onTagClick(tag)}>
      #{tag}
    </button>
  ));
}
