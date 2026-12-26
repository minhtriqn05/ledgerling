import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { bulkChangeCategory } from '../../api/transactions.js';
import { useSave } from '../../hooks/useSave.js';
import CategoryGroups from '../../components/Form/CategoryGroups.jsx';
import FieldGroup from '../../components/Form/FieldGroup.jsx';
import FormDialog from '../../components/Form/FormDialog.jsx';
import Hint from '../../components/Form/Hint.jsx';
import styles from './BulkCategoryDialog.module.css';

// Moves the ticked transactions to one category (the type of each follows the category).
// ids: the ids of the ticked rows, categories: all the user's categories.
// onChanged({ updated, category }) runs after the API said OK.
export default function BulkCategoryDialog({ ids, categories, onChanged, onClose }) {
  const { t } = useTranslation();
  const [categoryId, setCategoryId] = useState('');
  const { saving, error, setError, save } = useSave(({ updated }) =>
    onChanged({ updated, category: categories.find((category) => category._id === categoryId) })
  );

  function handleSubmit() {
    if (!categoryId) return setError(t('form.chooseCategory'));
    save(() => bulkChangeCategory(ids, categoryId));
  }

  return (
    <FormDialog
      title={t('transactions.changeCategory')}
      saving={saving}
      error={error}
      submitLabel={t('transactions.changeCategory')}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <Hint>{t('transactions.moveTo', { count: ids.length })}</Hint>
      <FieldGroup label={t('categories.new')} hideLabel>
        <CategoryGroups categories={categories} selectedId={categoryId} onSelect={setCategoryId} disabled={saving} />
      </FieldGroup>
      <p className={styles.note}>{t('transactions.moveHint')}</p>
    </FormDialog>
  );
}
