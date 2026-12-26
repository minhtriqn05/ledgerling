import { useTranslation } from 'react-i18next';
import CategoryChips from './CategoryChips.jsx';
import styles from './Form.module.css';

// The chips of the expense and the income categories, each kind under its name. A kind without categories is left out.
export default function CategoryGroups({ categories, ...chips }) {
  const { t } = useTranslation();
  return ['expense', 'income'].map((type) => {
    const group = categories.filter((category) => category.type === type);
    if (group.length === 0) return null;
    return (
      <div key={type} className={styles.chipGroup}>
        <span className={styles.chipGroupLabel}>{t(`common.${type}`)}</span>
        <CategoryChips categories={group} {...chips} />
      </div>
    );
  });
}
