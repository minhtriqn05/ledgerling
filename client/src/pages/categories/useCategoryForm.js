import { useTranslation } from 'react-i18next';
import { createCategory, updateCategory } from '../../api/categories.js';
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
export function useCategoryForm({ category, defaultType, onSaved }) {
  const { t } = useTranslation();
  const [fields, change] = useFields(() => startFields(category, defaultType));
  const { saving, error, setError, save } = useSave(onSaved);

  function handleSubmit(event) {
    event.preventDefault();
    const { name, type, debtKind, color, icon } = fields;
    // Basic checks first; the server validates again.
    if (!name.trim()) return setError(t('form.enterName'));
    if (type === 'debt' && !debtKind) return setError(t('categories.chooseKind'));

    // icon: null takes the icon of an edited category away
    const data = { name: name.trim(), color, icon };
    // The type and the debt kind cannot change, so an edit does not send them
    if (!category) data.type = type;
    if (!category && type === 'debt') data.debtKind = debtKind;
    save(() => (category ? updateCategory(category._id, data) : createCategory(data)));
  }

  return { fields, change, handleSubmit, saving, error };
}
