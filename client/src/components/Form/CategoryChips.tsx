import type { CategorySummary } from '../../api/types.ts';
import CategoryMark from '../CategoryMark/CategoryMark.tsx';
import Icon from '../Icon.tsx';
import styles from './Form.module.css';

export interface CategoryChipsProps {
  categories: Pick<CategorySummary, '_id' | 'name' | 'color' | 'icon'>[];
  selectedId: string | null | undefined;
  onSelect: (id: string) => void;
  disabled?: boolean;
}

// One row of category chips, of which one can be chosen. The chosen one shows a check in the place of its icon.
export default function CategoryChips({ categories, selectedId, onSelect, disabled }: CategoryChipsProps) {
  return (
    <div className={styles.chips}>
      {categories.map((category) => {
        const selected = category._id === selectedId;
        return (
          <button
            key={category._id}
            type="button"
            className={selected ? `${styles.chip} ${styles.chipSelected}` : styles.chip}
            style={{ '--tone': category.color }}
            aria-pressed={selected}
            disabled={disabled}
            onClick={() => onSelect(category._id)}
          >
            {selected ? <Icon name="check" size={14} /> : <CategoryMark category={category} />}
            <span className={styles.chipName}>{category.name}</span>
          </button>
        );
      })}
    </div>
  );
}
