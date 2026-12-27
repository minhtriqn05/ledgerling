import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { bulkChangeCategory } from '../../api/transactions.ts';
import type { AnswerOf, Category } from '../../api/types.ts';
import { useSave } from '../../hooks/useSave.ts';
import { chosenIn } from '../../utils/chosen.ts';
import CategoryGroups from '../../components/Form/CategoryGroups.tsx';
import FieldGroup from '../../components/Form/FieldGroup.tsx';
import FormDialog from '../../components/Form/FormDialog.tsx';
import Hint from '../../components/Form/Hint.tsx';
import WaitForCategories from '../../components/Form/WaitForCategories.tsx';
import type { CategoriesAnswer } from './CategoriesOfType.tsx';
import styles from './BulkCategoryDialog.module.css';

export interface Moved {
  updated: number;
  category: Category;
}

interface BulkCategoryDialogProps {
  ids: string[];
  categories: CategoriesAnswer;
  onChanged: (moved: Moved) => void;
  onClose: () => void;
}

// Moves the ticked transactions to one category (the type of each follows the category).
// ids: the ids of the ticked rows, categories: what useAnswer gives for all of them.
// onChanged({ updated, category }) runs after the API said OK.
export default function BulkCategoryDialog({ ids, categories, onChanged, onClose }: BulkCategoryDialogProps) {
  const { t } = useTranslation();
  const [categoryId, setCategoryId] = useState('');
  const category = chosenIn(categories.data, categoryId);
  // Nothing is saved without a category (problems below)
  const { saving, save } = useSave(({ updated }: AnswerOf<'PATCH /transactions/bulk-category'>) =>
    onChanged({ updated, category: category! })
  );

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
