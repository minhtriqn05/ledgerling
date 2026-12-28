import { useTranslation } from 'react-i18next';
import { createCategory, updateCategory } from '../../api/categories.ts';
import type { BodyOf, Category } from '../../api/types.ts';
import { seenVersion } from '../../api/versions.ts';
import { categoriesInOrder } from '../../data/order.ts';
import { savedIn } from '../../data/patch.ts';
import { allCategories } from '../../data/queries.ts';
import { useDraftFields } from '../../hooks/useDraft.ts';
import { useSave } from '../../hooks/useSave.ts';
import { presetColors } from '../../utils/presetColors.ts';

interface CategoryFields {
  name: string;
  type: Category['type'];
  debtKind: NonNullable<Category['debtKind']> | '';
  color: string;
  icon: string | null;
}

interface CategoryFormOptions {
  category: Category | null;
  defaultType: Category['type'];
  onSaved: (category: Category) => void;
}

// The fields of the category that is edited, or of a new one of this type
const startFields = (category: Category | null, type: Category['type']): CategoryFields => ({
  name: category?.name ?? '',
  type: category?.type ?? type,
  debtKind: category ? (category.debtKind ?? '') : type === 'debt' ? 'lend' : '', // '' = not a debt category
  color: category?.color.toUpperCase() ?? presetColors()[0]!.hex,
  icon: category?.icon ?? null, // an icon name (older categories: an emoji), or null for Auto
});

// The state of CategoryForm: the fields, their checks and the request.
// change({ name: 'Coffee' }) changes one or more fields. onSaved(category) receives the category returned by the API.
export function useCategoryForm({ category, defaultType, onSaved }: CategoryFormOptions) {
  const { t } = useTranslation();
  // Words typed for a new expense category do not come back in the form of an income one
  const draft = `category.${category?._id ?? `new.${defaultType}`}`;
  const { saving, away, save } = useSave<Category>(onSaved);
  const [fields, change] = useDraftFields(draft, () => startFields(category, defaultType), saving);
  const problems = { name: fields.name.trim() ? '' : t('form.enterName') };

  function submit() {
    const { name, type, debtKind, color, icon } = fields;
    // icon: null takes the icon of an edited category away
    const data: BodyOf<'PATCH /categories/{id}'> & Partial<BodyOf<'POST /categories'>> & { name: string; color: string } = {
      name: name.trim(),
      color,
      icon,
    };
    // The type and the debt kind cannot change, so an edit does not send them
    if (!category) data.type = type;
    if (!category && type === 'debt') data.debtKind = debtKind as NonNullable<Category['debtKind']>;
    // A new one has its type: it was added above
    const request = () =>
      category ? updateCategory(category._id, { ...data, version: seenVersion(category) }) : createCategory({ ...data, type });
    const { send, show } = savedIn(allCategories.key, { ...category, ...data }, request, categoriesInOrder);
    save(send, show);
  }

  return { fields, change, problems, submit, saving, away };
}
