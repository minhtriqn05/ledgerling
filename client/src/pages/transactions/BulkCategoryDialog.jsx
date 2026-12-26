import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { bulkChangeCategory } from '../../api/transactions.js';
import { useSave } from '../../hooks/useSave.js';
import { chosenIn } from '../../utils/chosen.js';
import CategoryGroups from '../../components/Form/CategoryGroups.jsx';
import FieldGroup from '../../components/Form/FieldGroup.jsx';
import FormDialog from '../../components/Form/FormDialog.jsx';
import Hint from '../../components/Form/Hint.jsx';
import WaitForCategories from '../../components/Form/WaitForCategories.jsx';
import styles from './BulkCategoryDialog.module.css';

// Moves the ticked transactions to one category (the type of each follows the category).
// ids: the ids of the ticked rows, categories: what useAnswer gives for all of them.
// onChanged({ updated, category }) runs after the API said OK.
export default function BulkCategoryDialog({ ids, categories, onChanged, onClose }) {
  const { t } = useTranslation();
  const [categoryId, setCategoryId] = useState('');
  const category = chosenIn(categories.data, categoryId);
  const { saving, save } = useSave(({ updated }) => onChanged({ updated, category }));

  return (
    <FormDialog
      title={t('transactions.changeCategory')}
      saving={saving}
      problems={{ categoryId: category ? '' : t('form.chooseCategory') }}
      submitLabel={t('transactions.changeCategory')}
      onSubmit={() => save(() => bulkChangeCategory(ids, categoryId))}
      onClose={onClose}
    >
      <Hint>{t('transactions.moveTo', { count: ids.length })}</Hint>
      <FieldGroup name="categoryId" label={t('categories.new')} hideLabel>
        <WaitForCategories answer={categories}>
          <CategoryGroups categories={categories.data ?? []} selectedId={categoryId} onSelect={setCategoryId} disabled={saving} />
        </WaitForCategories>
      </FieldGroup>
      <p className={styles.note}>{t('transactions.moveHint')}</p>
    </FormDialog>
  );
}
