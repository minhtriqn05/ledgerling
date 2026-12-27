import type { CategorySummary } from '../../api/types.ts';
import CategoryMark from '../CategoryMark/CategoryMark.tsx';
import styles from './CategoryChip.module.css';

interface CategoryChipProps {
  category: Pick<CategorySummary, 'name' | 'color' | 'icon'>;
  text?: string;
  selected?: boolean;
}

// A category as a chip that only shows it: its icon and its name on a light tint of its color. (The chips to choose from
// are components/Form/CategoryChips.)
// text: what to show in the place of the name. selected: the look of the chosen chip.
export default function CategoryChip({ category, text, selected = false }: CategoryChipProps) {
  return (
    <span className={selected ? `${styles.chip} ${styles.selected}` : styles.chip} style={{ '--tone': category.color }}>
      <CategoryMark category={category} />
      <span className={styles.name}>{text ?? category.name}</span>
    </span>
  );
}
