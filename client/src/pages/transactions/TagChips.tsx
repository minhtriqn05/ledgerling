import { useTranslation } from 'react-i18next';
import styles from './TagChips.module.css';

// The tags of one transaction as small buttons: a click filters the list by that tag.
interface TagChipsProps {
  tags?: string[];
  onTagClick: (tag: string) => void;
  className?: string;
}

export default function TagChips({ tags = [], onTagClick, className = '' }: TagChipsProps) {
  const { t } = useTranslation();

  return (
    <span className={`${styles.tags} ${className}`}>
      {tags.map((tag) => (
        <button
          key={tag}
          type="button"
          className={styles.tag}
          aria-label={t('transactions.filterByTag', { tag })}
          onClick={() => onTagClick(tag)}
        >
          #{tag}
        </button>
      ))}
    </span>
  );
}
