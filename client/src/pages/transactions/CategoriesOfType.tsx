import type { Category } from '../../api/types.ts';
import CategoryChips from '../../components/Form/CategoryChips.tsx';
import NoCategories from '../../components/Form/NoCategories.tsx';
import WaitForCategories from '../../components/Form/WaitForCategories.tsx';
import type { useChoices } from '../../data/useAnswer.ts';

export type CategoriesAnswer = ReturnType<typeof useChoices<Category>>;
export interface ChipChoice {
  selectedId: string;
  onSelect: (id: string) => void;
  disabled?: boolean;
}
interface CategoriesOfTypeProps extends ChipChoice {
  type: 'income' | 'expense';
  categories: CategoriesAnswer;
}

// The chips of the expense or of the income categories, or the way to create the first one.
// categories: what useAnswer gives for them. The other props are those of CategoryChips (selectedId, onSelect, disabled).
export default function CategoriesOfType({ type, categories, ...chips }: CategoriesOfTypeProps) {
  const ofType = (categories.data ?? []).filter((category) => category.type === type);
  return (
    <WaitForCategories answer={categories}>
      {ofType.length > 0 ? <CategoryChips categories={ofType} {...chips} /> : <NoCategories type={type} />}
    </WaitForCategories>
  );
}
