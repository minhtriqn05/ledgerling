import CategoryChips from '../../components/Form/CategoryChips.jsx';
import NoCategories from '../../components/Form/NoCategories.jsx';

// The chips of the expense or of the income categories, or the way to create the first one.
// The other props are those of CategoryChips (selectedId, onSelect, disabled).
export default function CategoriesOfType({ type, categories, ...chips }) {
  const ofType = categories.filter((category) => category.type === type);
  if (ofType.length === 0) return <NoCategories type={type} />;
  return <CategoryChips categories={ofType} {...chips} />;
}
