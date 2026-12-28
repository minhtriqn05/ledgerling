import type { CategorySummary } from '../../api/types.ts';
import { resolveCategoryIcon } from '../../utils/categoryIcons.ts';
import { categoryPicture } from './pictures.ts';
import styles from './CategoryMark.module.css';

interface CategoryMarkProps {
  category: Pick<CategorySummary, 'name' | 'icon'>;
  size?: number;
}

// The small glass thing in front of a category name. Which one comes from the category, or is guessed from its name
// (utils/categoryIcons.ts). The name next to it already says everything, so it is hidden from screen readers.
// size: in px. 48 in a list, 26 in a chip.
export default function CategoryMark({ category, size = 48 }: CategoryMarkProps) {
  const { picture, emoji } = resolveCategoryIcon(category);
  if (emoji !== undefined) {
    return (
      <span className={`${styles.mark} ${styles.emoji}`} style={{ '--size': `${size}px` }} data-testid="category-mark" aria-hidden="true">
        {emoji}
      </span>
    );
  }
  return (
    <img
      className={styles.mark}
      src={categoryPicture(picture)}
      width={size}
      height={size}
      alt=""
      loading="lazy"
      decoding="async"
      data-testid="category-mark"
      data-picture={picture}
      aria-hidden="true"
    />
  );
}
