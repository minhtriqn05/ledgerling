import { useState, type ComponentProps } from 'react';
import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { createBudget, updateBudget } from '../../api/budgets.ts';
import type { Budget } from '../../api/types.ts';
import { seenVersion } from '../../api/versions.ts';
import { budgetsInOrder } from '../../data/order.ts';
import { savedIn } from '../../data/patch.ts';
import { budgetsOf } from '../../data/queries.ts';
import { useSave } from '../../hooks/useSave.ts';
import { formatMonth } from '../../utils/vnDate.ts';
import CategoryChip from '../../components/CategoryChip/CategoryChip.tsx';
import AmountField from '../../components/Form/AmountField.tsx';
import CategoryChips from '../../components/Form/CategoryChips.tsx';
import FieldGroup from '../../components/Form/FieldGroup.tsx';
import FormDialog from '../../components/Form/FormDialog.tsx';
import Hint from '../../components/Form/Hint.tsx';
import WaitForCategories from '../../components/Form/WaitForCategories.tsx';
import { useFreeCategories } from './useFreeCategories.ts';

interface BudgetFormDialogProps {
  budget: Budget | null | undefined;
  month: string;
  onSaved: (budget: Budget) => void;
  onClose: () => void;
}

interface BudgetCategoryProps {
  budget: Budget | null | undefined;
  month: string;
  categories: ReturnType<typeof useFreeCategories>;
  chosenId: string;
  onChoose: ComponentProps<typeof CategoryChips>['onSelect'];
  disabled: boolean;
}

// The category cannot change after the budget is created
function BudgetCategory({ budget, month, categories, chosenId, onChoose, disabled }: BudgetCategoryProps) {
  if (budget) return <CategoryChip category={budget.category} selected />;
  const choices = categories.data ?? [];
  if (choices.length > 0) return <CategoryChips categories={choices} selectedId={chosenId} onSelect={onChoose} disabled={disabled} />;
  return (
    <WaitForCategories answer={categories}>
      <Hint>
        <Trans i18nKey="budgets.allHaveBudget" values={{ month: formatMonth(month) }} components={{ a: <Link to="/categories" /> }} />
      </Hint>
    </WaitForCategories>
  );
}

// "Add budget" dialog, or "Edit budget" when `budget` is given.
// The page mounts it only while it is open, so the fields start from the props each time.
// month: the one of the budget. The page can show another one before it is saved. onSaved(budget) receives the budget returned
// by the API.
export default function BudgetFormDialog({ budget, month, onSaved, onClose }: BudgetFormDialogProps) {
  const { t } = useTranslation();
  const isEdit = Boolean(budget);
  const [categoryId, setCategoryId] = useState('');
  const [amount, setAmount] = useState(budget ? String(budget.amount) : ''); // digits only
  const { saving, away, save } = useSave(onSaved);
  const categories = useFreeCategories(month);
  const choices = categories.data ?? [];
  // A category that was chosen can be gone by now: it got its budget on another device
  const chosen = choices.find(({ _id }) => _id === categoryId);
  const problems = {
    categoryId: isEdit || chosen ? '' : t('form.chooseCategory'),
    amount: Number(amount) ? '' : t('form.enterAmount'),
  };

  function handleSubmit() {
    const limit = Number(amount);
    // isEdit says that there is a budget
    const item = isEdit ? { ...budget!, amount: limit } : { category: chosen, amount: limit };
    const request = () =>
      isEdit
        ? updateBudget(budget!._id, { amount: limit, version: seenVersion(budget!) })
        : createBudget({ categoryId, month, amount: limit });
    const { send, show } = savedIn(budgetsOf(month).key, item, request, budgetsInOrder);
    save(send, show);
  }

  return (
    <FormDialog
      title={isEdit ? t('budgets.edit') : t('budgets.add')}
      saving={saving}
      away={away}
      problems={problems}
      submitLabel={isEdit ? t('common.saveChanges') : t('budgets.save')}
      canSubmit={isEdit || choices.length > 0}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <Hint>{t('budgets.forMonth', { month: formatMonth(month) })}</Hint>
      <FieldGroup name="categoryId" label={t('common.category')}>
        <BudgetCategory
          budget={budget}
          month={month}
          categories={categories}
          chosenId={categoryId}
          onChoose={setCategoryId}
          disabled={saving}
        />
      </FieldGroup>
      <AmountField
        name="amount"
        label={t('budgets.monthlyLimit')}
        tone="expense"
        data-autofocus={isEdit ? '' : undefined}
        value={amount}
        onChange={setAmount}
      />
    </FormDialog>
  );
}
