import CategoryChips from '../../components/Form/CategoryChips.jsx';
import NoCategories from '../../components/Form/NoCategories.jsx';
import WaitForCategories from '../../components/Form/WaitForCategories.jsx';

// The chips of the expense or of the income categories, or the way to create the first one.
// categories: what useAnswer gives for them. The other props are those of CategoryChips (selectedId, onSelect, disabled).
export default function CategoriesOfType({ type, categories, ...chips }) {
  const ofType = (categories.data ?? []).filter((category) => category.type === type);
  return (
    <WaitForCategories answer={categories}>
      {ofType.length > 0 ? <CategoryChips categories={ofType} {...chips} /> : <NoCategories type={type} />}
    </WaitForCategories>
  );
}
