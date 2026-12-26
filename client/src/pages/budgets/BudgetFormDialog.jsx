import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { createBudget, updateBudget } from '../../api/budgets.js';
import { useSave } from '../../hooks/useSave.js';
import { formatMonth } from '../../utils/vnDate.js';
import CategoryChip from '../../components/CategoryChip/CategoryChip.jsx';
import AmountField from '../../components/Form/AmountField.jsx';
import CategoryChips from '../../components/Form/CategoryChips.jsx';
import FieldGroup from '../../components/Form/FieldGroup.jsx';
import FormDialog from '../../components/Form/FormDialog.jsx';
import Hint from '../../components/Form/Hint.jsx';
import RetryHint from '../../components/Form/RetryHint.jsx';

// "Add budget" dialog, or "Edit budget" when `budget` is given.
// The page mounts it only while it is open, so the fields start from the props each time.
// availableCategories: the expense categories that have no budget in `month` yet (only used when adding); null while they
// load, or when that failed (categoriesFailed, and onReloadCategories asks again).
// onSaved(budget) receives the budget returned by the API.
export default function BudgetFormDialog({
  budget,
  month,
  availableCategories,
  categoriesFailed = false,
  onReloadCategories,
  onSaved,
  onClose,
}) {
  const { t } = useTranslation();
  const isEdit = Boolean(budget);
  const [categoryId, setCategoryId] = useState('');
  const [amount, setAmount] = useState(budget ? String(budget.amount) : ''); // digits only
  const { saving, error, setError, save } = useSave(onSaved);

  function handleSubmit() {
    // Basic checks first; the server validates again.
    if (!isEdit && !categoryId) return setError(t('form.chooseCategory'));
    if (!Number(amount)) return setError(t('form.enterAmount'));

    save(() => (isEdit ? updateBudget(budget._id, Number(amount)) : createBudget({ categoryId, month, amount: Number(amount) })));
  }

  function renderCategory() {
    // The category cannot change after the budget is created
    if (isEdit) return <CategoryChip category={budget.category} selected />;
    if (categoriesFailed) return <RetryHint onRetry={onReloadCategories}>{t('categories.loadFailed')}</RetryHint>;
    if (!availableCategories) return <Hint>{t('categories.loading')}</Hint>;
    if (availableCategories.length > 0) {
      return <CategoryChips categories={availableCategories} selectedId={categoryId} onSelect={setCategoryId} disabled={saving} />;
    }
    return (
      <Hint>
        <Trans i18nKey="budgets.allHaveBudget" values={{ month: formatMonth(month) }} components={{ a: <Link to="/categories" /> }} />
      </Hint>
    );
  }

  return (
    <FormDialog
      title={isEdit ? t('budgets.edit') : t('budgets.add')}
      saving={saving}
      error={error}
      submitLabel={isEdit ? t('common.saveChanges') : t('budgets.save')}
      canSubmit={isEdit || availableCategories?.length > 0}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <Hint>{formatMonth(month)}</Hint>
      <FieldGroup label={t('common.category')}>{renderCategory()}</FieldGroup>
      <AmountField
        id="budget-amount"
        label={t('budgets.monthlyLimit')}
        tone="expense"
        data-autofocus={isEdit ? '' : undefined}
        value={amount}
        onChange={setAmount}
      />
    </FormDialog>
  );
}
