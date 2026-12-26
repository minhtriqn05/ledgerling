import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { createBudget, updateBudget } from '../../api/budgets.js';
import { seenVersion } from '../../api/versions.js';
import { budgetsInOrder } from '../../data/order.js';
import { savedIn } from '../../data/patch.js';
import { budgetsOf } from '../../data/queries.js';
import { useSave } from '../../hooks/useSave.js';
import { formatMonth } from '../../utils/vnDate.js';
import CategoryChip from '../../components/CategoryChip/CategoryChip.jsx';
import AmountField from '../../components/Form/AmountField.jsx';
import CategoryChips from '../../components/Form/CategoryChips.jsx';
import FieldGroup from '../../components/Form/FieldGroup.jsx';
import FormDialog from '../../components/Form/FormDialog.jsx';
import Hint from '../../components/Form/Hint.jsx';
import WaitForCategories from '../../components/Form/WaitForCategories.jsx';
import { useFreeCategories } from './useFreeCategories.js';

// "Add budget" dialog, or "Edit budget" when `budget` is given.
// The page mounts it only while it is open, so the fields start from the props each time.
// month: the one of the budget. The page can show another one before it is saved. onSaved(budget) receives the budget returned
// by the API.
export default function BudgetFormDialog({ budget, month, onSaved, onClose }) {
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
    const item = isEdit ? { ...budget, amount: limit } : { category: chosen, amount: limit };
    const request = () => (isEdit ? updateBudget(budget._id, { amount: limit, version: seenVersion(budget) }) : createBudget({ categoryId, month, amount: limit }));
    const { send, show } = savedIn(budgetsOf(month).key, item, request, budgetsInOrder);
    save(send, show);
  }

  function renderCategory() {
    // The category cannot change after the budget is created
    if (isEdit) return <CategoryChip category={budget.category} selected />;
    if (choices.length > 0) {
      return <CategoryChips categories={choices} selectedId={categoryId} onSelect={setCategoryId} disabled={saving} />;
    }
    return (
      <WaitForCategories answer={categories}>
        <Hint>
          <Trans i18nKey="budgets.allHaveBudget" values={{ month: formatMonth(month) }} components={{ a: <Link to="/categories" /> }} />
        </Hint>
      </WaitForCategories>
    );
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
        {renderCategory()}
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
