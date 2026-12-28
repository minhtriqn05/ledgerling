import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { bulkChangeCategory } from '../../api/transactions.ts';
import type { AnswerOf, Category } from '../../api/types.ts';
import { useSave } from '../../hooks/useSave.ts';
import { chosenIn } from '../../utils/chosen.ts';
import CategoryPicker from '../../components/Entry/CategoryPicker.tsx';
import FormDialog from '../../components/Form/FormDialog.tsx';
import Hint from '../../components/Form/Hint.tsx';
import WaitForCategories from '../../components/Form/WaitForCategories.tsx';
import type { CategoriesAnswer } from '../recurring/useRules.ts';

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
  // One of the debts needs a debt, which a whole list of transactions does not have
  const usual = (categories.data ?? []).filter(({ type }) => type !== 'debt');
  const category = chosenIn(categories.data, categoryId);
  // Nothing is saved without a category (problems below)
  const { saving, save } = useSave(({ updated }: AnswerOf<'PATCH /transactions/bulk-category'>) =>
    onChanged({ updated, category: category! })
  );

  return (
    <FormDialog
      title={t('transactions.changeCategoryOf', { count: ids.length })}
      saving={saving}
      problems={{ categoryId: category ? '' : t('form.chooseCategory') }}
      submitLabel={t('entry.save')}
      onSubmit={() => save(() => bulkChangeCategory(ids, categoryId))}
      onClose={onClose}
    >
      <WaitForCategories answer={categories}>
        <CategoryPicker categories={usual} chosen={categoryId} onChoose={setCategoryId} disabled={saving} />
      </WaitForCategories>
      <Hint>{t('transactions.moveHint')}</Hint>
    </FormDialog>
  );
}
