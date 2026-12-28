import { useTranslation } from 'react-i18next';
import type { Category } from '../../api/types.ts';
import CategoryMark from '../CategoryMark/CategoryMark.tsx';
import FieldGroup from '../Form/FieldGroup.tsx';
import styles from './CategoryPicker.module.css';

interface CategoryPickerProps {
  categories: Pick<Category, '_id' | 'name' | 'icon'>[];
  chosen: string;
  onChoose: (id: string) => void;
  disabled?: boolean;
  size?: number; // of the pictures
  showLabel?: boolean;
  more?: { label: string; icon: string; onPress: () => void };
}

// The categories as a grid of pictures, of which one is chosen. more: one last button that leads somewhere else, such as the payment
// of a debt.
export default function CategoryPicker({ categories, chosen, onChoose, disabled, size = 50, showLabel = false, more }: CategoryPickerProps) {
  const { t } = useTranslation();
  return (
    <FieldGroup name="categoryId" label={t('common.category')} hideLabel={!showLabel}>
      <div className={styles.grid}>
        {categories.map((category) => (
          <button key={category._id} type="button" aria-pressed={category._id === chosen} disabled={disabled} onClick={() => onChoose(category._id)}>
            <CategoryMark category={category} size={size} />
            <span>{category.name}</span>
          </button>
        ))}
        {more && (
          <button type="button" disabled={disabled} onClick={more.onPress}>
            <CategoryMark category={{ name: more.label, icon: more.icon }} size={size} />
            <span>{more.label}</span>
          </button>
        )}
      </div>
    </FieldGroup>
  );
}
