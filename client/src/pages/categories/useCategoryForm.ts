import { useTranslation } from 'react-i18next';
import { createCategory, updateCategory } from '../../api/categories.ts';
import type { BodyOf, Category } from '../../api/types.ts';
import { seenVersion } from '../../api/versions.ts';
import { categoriesInOrder } from '../../data/order.ts';
import { savedIn } from '../../data/patch.ts';
import { allCategories } from '../../data/queries.ts';
import { useDraftFields } from '../../hooks/useDraft.ts';
import { useSave } from '../../hooks/useSave.ts';
import { dropDraft } from '../../utils/drafts.ts';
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
  onShow: (type: Category['type']) => void;
  onSaved: (category: Category) => void;
}

// The fields of the category that is edited, or of a new one of this type
const startFields = (category: Category | null, type: Category['type']): CategoryFields => ({
  name: category?.name ?? '',
  type: category?.type ?? type,
  debtKind: category?.debtKind ?? '', // '' = not chosen, or not a debt category
  color: category?.color.toUpperCase() ?? presetColors()[0]!.hex,
  icon: category?.icon ?? null, // an icon name (older categories: an emoji), or null for Auto
});

// The state of CategoryForm: the fields, their checks and the request.
// change({ name: 'Coffee' }) changes one or more fields. onSaved(category) receives the category returned by the API; the
// page then opens a fresh form, so there is nothing to reset here.
export function useCategoryForm({ category, defaultType, onShow, onSaved }: CategoryFormOptions) {
  const { t } = useTranslation();
  const draft = `category.${category?._id ?? 'new'}`;
  // The fresh form is drawn before this one is gone, so it would find what was typed here
  const { saving, save } = useSave<Category>((saved) => {
    dropDraft(draft);
    onSaved(saved);
  });
  const [fields, change] = useDraftFields(draft, () => startFields(category, defaultType), saving);
  const problems = {
    name: fields.name.trim() ? '' : t('form.enterName'),
    debtKind: fields.type === 'debt' && !fields.debtKind ? t('categories.chooseKind') : '',
  };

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
    // A debt category without its kind is a problem of the form, so it is chosen by now
    if (!category && type === 'debt') data.debtKind = debtKind as NonNullable<Category['debtKind']>;
    // A new one has its type: it was added above
    const request = () =>
      category ? updateCategory(category._id, { ...data, version: seenVersion(category) }) : createCategory({ ...data, type });
    const { send, show } = savedIn(allCategories.key, { ...category, ...data }, request, categoriesInOrder);
    save(send, () => {
      onShow(type);
      return show();
    });
  }

  return { fields, change, problems, submit, saving };
}
