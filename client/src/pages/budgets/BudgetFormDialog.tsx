import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { createBudget, updateBudget } from '../../api/budgets.ts';
import type { Budget, Category } from '../../api/types.ts';
import { seenVersion } from '../../api/versions.ts';
import { budgetsInOrder } from '../../data/order.ts';
import { savedIn } from '../../data/patch.ts';
import { budgetsOf } from '../../data/queries.ts';
import { useSave } from '../../hooks/useSave.ts';
import { formatVnd } from '../../utils/format.ts';
import { formatMonth, formatMonthName } from '../../utils/vnDate.ts';
import CategoryMark from '../../components/CategoryMark/CategoryMark.tsx';
import Chip, { ChipRow } from '../../components/Chip/Chip.tsx';
import BigAmount from '../../components/Form/BigAmount.tsx';
import FieldGroup from '../../components/Form/FieldGroup.tsx';
import FormDialog from '../../components/Form/FormDialog.tsx';
import Hint from '../../components/Form/Hint.tsx';
import WaitForCategories from '../../components/Form/WaitForCategories.tsx';
import styles from './BudgetFormDialog.module.css';
import { useFreeCategories } from './useFreeCategories.ts';

const STEPS = [500_000, 1_000_000, 2_000_000];

interface BudgetFormDialogProps {
  budget?: Budget | null;
  month: string;
  category?: Category; // chosen from the start
  onSaved: (budget: Budget) => void;
  onDelete?: () => void; // only for a budget that exists
  onClose: () => void;
}

// The category of a budget that exists cannot change. While it is being chosen, the ones that have no budget yet are offered.
function BudgetCategory({ budget }: { budget: Budget }) {
  const { t } = useTranslation();
  const { category, spent, month } = budget;
  return (
    <div className={styles.category}>
      <CategoryMark category={category} size={58} />
      <div>
        <b>{category.name}</b>
        <small>{t('budgets.spentIn', { month: formatMonthName(month), amount: formatVnd(spent) })}</small>
      </div>
    </div>
  );
}

interface CategoryChoiceProps {
  month: string;
  categories: ReturnType<typeof useFreeCategories>;
  chosenId: string;
  onChoose: (id: string) => void;
  disabled: boolean;
}

function CategoryChoice({ month, categories, chosenId, onChoose, disabled }: CategoryChoiceProps) {
  const { t } = useTranslation();
  const choices = categories.data ?? [];
  if (choices.length === 0) {
    return (
      <WaitForCategories answer={categories}>
        <Hint>
          <Trans i18nKey="budgets.allHaveBudget" values={{ month: formatMonth(month) }} components={{ a: <Link to="/categories" /> }} />
        </Hint>
      </WaitForCategories>
    );
  }
  return (
    <FieldGroup name="categoryId" label={t('common.category')} hideLabel>
      <ChipRow>
        {choices.map(({ _id, name }) => (
          <Chip key={_id} chosen={_id === chosenId} disabled={disabled} onClick={() => onChoose(_id)}>
            {name}
          </Chip>
        ))}
      </ChipRow>
    </FieldGroup>
  );
}

// "Add budget" dialog, or "Edit budget" when `budget` is given.
// The page mounts it only while it is open, so the fields start from the props each time.
// month: the one of the budget. The page can show another one before it is saved. onSaved(budget) receives the budget returned
// by the API.
export default function BudgetFormDialog({ budget, month, category, onSaved, onDelete, onClose }: BudgetFormDialogProps) {
  const { t } = useTranslation();
  const isEdit = Boolean(budget);
  const [categoryId, setCategoryId] = useState(category?._id ?? '');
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
      submitLabel={t('entry.save')}
      canSubmit={isEdit || choices.length > 0}
      onSubmit={handleSubmit}
      onDelete={isEdit ? onDelete : undefined}
      deleteLabel={t('budgets.remove')}
      onClose={onClose}
    >
      {budget ? (
        <BudgetCategory budget={budget} />
      ) : (
        <CategoryChoice month={month} categories={categories} chosenId={categoryId} onChoose={setCategoryId} disabled={saving} />
      )}
      <BigAmount
        name="amount"
        label={t('budgets.monthlyLimit')}
        steps={STEPS}
        disabled={saving}
        data-autofocus={isEdit || category ? '' : undefined}
        value={amount}
        onChange={setAmount}
      />
    </FormDialog>
  );
}
