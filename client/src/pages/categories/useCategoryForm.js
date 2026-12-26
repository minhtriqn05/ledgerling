import { useTranslation } from 'react-i18next';
import { createCategory, updateCategory } from '../../api/categories.js';
import { seenVersion } from '../../api/versions.js';
import { categoriesInOrder } from '../../data/order.js';
import { savedIn } from '../../data/patch.js';
import { allCategories } from '../../data/queries.js';
import { useFields } from '../../hooks/useFields.js';
import { useSave } from '../../hooks/useSave.js';
import { presetColors } from '../../utils/presetColors.js';

// The fields of the category that is edited, or of a new one of this type
const startFields = (category, type) => ({
  name: category?.name ?? '',
  type: category?.type ?? type,
  debtKind: category?.debtKind ?? '', // '' = not chosen, or not a debt category
  color: category?.color.toUpperCase() ?? presetColors()[0].hex,
  icon: category?.icon ?? null, // an icon name (older categories: an emoji), or null for Auto
});

// The state of CategoryForm: the fields, their checks and the request.
// change({ name: 'Coffee' }) changes one or more fields. onSaved(category) receives the category returned by the API; the
// page then opens a fresh form, so there is nothing to reset here.
export function useCategoryForm({ category, defaultType, onShow, onSaved }) {
  const { t } = useTranslation();
  const [fields, change] = useFields(() => startFields(category, defaultType));
  const { saving, save } = useSave(onSaved);
  const problems = {
    name: fields.name.trim() ? '' : t('form.enterName'),
    debtKind: fields.type === 'debt' && !fields.debtKind ? t('categories.chooseKind') : '',
  };

  function submit() {
    const { name, type, debtKind, color, icon } = fields;
    // icon: null takes the icon of an edited category away
    const data = { name: name.trim(), color, icon };
    // The type and the debt kind cannot change, so an edit does not send them
    if (!category) data.type = type;
    if (!category && type === 'debt') data.debtKind = debtKind;
    const request = () => (category ? updateCategory(category._id, { ...data, version: seenVersion(category) }) : createCategory(data));
    const { send, show } = savedIn(allCategories.key, { ...category, ...data }, request, categoriesInOrder);
    save(send, () => {
      onShow(type);
      return show();
    });
  }

  return { fields, change, problems, submit, saving };
}
