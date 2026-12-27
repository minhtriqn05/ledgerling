import { useTranslation } from 'react-i18next';
import type { Category } from '../../api/types.ts';
import CategoryChips, { type CategoryChipsProps } from './CategoryChips.tsx';
import styles from './Form.module.css';

interface CategoryGroupsProps extends Omit<CategoryChipsProps, 'categories'> {
  categories: Pick<Category, '_id' | 'name' | 'color' | 'icon' | 'type'>[];
}

// The chips of the expense and the income categories, each kind under its name. A kind without categories is left out.
export default function CategoryGroups({ categories, ...chips }: CategoryGroupsProps) {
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
