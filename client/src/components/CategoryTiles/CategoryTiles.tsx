import { useTranslation } from 'react-i18next';
import type { Category } from '../../api/types.ts';
import { stableKey, type Shown } from '../../data/patch.ts';
import { lockedWhile } from '../../utils/locked.ts';
import CategoryMark from '../CategoryMark/CategoryMark.tsx';
import styles from './CategoryTiles.module.css';

interface CategoryTilesProps {
  categories: Shown<Category>[];
  size?: number; // of the pictures
  noteOf?: (category: Category) => string | undefined; // a few words below the name
  onPress: (category: Category) => void;
}

// Categories as tiles with their picture. A press on one opens its form, or that of its budget.
export default function CategoryTiles({ categories, size = 56, noteOf, onPress }: CategoryTilesProps) {
  const { t } = useTranslation();
  return (
    <ul className={styles.tiles} aria-label={t('nav.categories')}>
      {categories.map((category) => {
        const note = noteOf?.(category);
        return (
          <li key={stableKey(category)} {...lockedWhile(category.saving)}>
            <button type="button" aria-haspopup="dialog" data-testid="category-tile" onClick={() => onPress(category)}>
              <CategoryMark category={category} size={size} />
              <b>{category.name}</b>
              {note && <small>{note}</small>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
