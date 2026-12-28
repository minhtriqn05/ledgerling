import { useTranslation } from 'react-i18next';
import { updateDebt } from '../../api/debts.ts';
import type { BodyOf, Debt } from '../../api/types.ts';
import { seenVersion } from '../../api/versions.ts';
import { debtsInOrder } from '../../data/order.ts';
import { savedIn } from '../../data/patch.ts';
import { allCategories, allDebts, allWallets } from '../../data/queries.ts';
import { useChoices } from '../../data/useAnswer.ts';
import { useDraftFields } from '../../hooks/useDraft.ts';
import { useSave } from '../../hooks/useSave.ts';
import { formatVnd } from '../../utils/format.ts';
import { fromDateInput, toDateInput } from '../../utils/vnDate.ts';

const startFields = (debt: Debt) => ({
  person: debt.person,
  amount: String(debt.principal), // digits only
  walletId: debt.wallet?._id,
  categoryId: debt.category?._id,
  date: toDateInput(debt.date),
  dueDate: debt.dueDate ? toDateInput(debt.dueDate) : '', // '' = the debt has none
  note: debt.note ?? '',
});

// The state of DebtFormDialog: the fields, their checks and the request.
// - change({ note: 'Repairs' }) changes one or more fields.
// - kindCategories: the debt categories of its kind, the system one (Đi vay / Cho vay) and the user's own.
// - wallet is the chosen one, takenBefore what the debt already took out of it (see OverAvailableNote).
export function useDebtForm(debt: Debt, onSaved: (debt: Debt) => void) {
  const { t } = useTranslation();
  const { saving, save } = useSave(onSaved);
  const [fields, change] = useDraftFields(`debt.${debt._id}`, () => startFields(debt), saving);
  const wallets = useChoices(allWallets).data ?? [];
  const kindCategories = (useChoices(allCategories).data ?? []).filter(({ debtKind }) => debtKind === debt.kind);

  const amount = Number(fields.amount);
  const belowPaid = amount < debt.paid ? t('debts.form.belowPaid', { amount: formatVnd(debt.paid) }) : '';
  const problems = {
    person: fields.person.trim() ? '' : t(`debts.form.enterPerson.${debt.kind}`),
    amount: amount ? belowPaid : t('form.enterAmount'),
    // Same format, so comparing the strings compares the days
    dueDate: fields.dueDate && fields.dueDate < fields.date ? t('errors.DUE_BEFORE_DATE') : '',
  };

  function submit() {
    const { person, walletId, categoryId, date, dueDate, note } = fields;
    const data: BodyOf<'PATCH /debts/{id}'> = { person: person.trim(), amount, note: note.trim(), dueDate: dueDate || null };
    if (walletId) data.walletId = walletId;
    if (categoryId && categoryId !== debt.category?._id) data.categoryId = categoryId;
    // The date is only sent when it changed, so an untouched one keeps its original time
    if (date !== toDateInput(debt.date)) data.date = fromDateInput(date);
    save(savedIn(allDebts.key, debt, () => updateDebt(debt._id, { ...data, version: seenVersion(debt) }), debtsInOrder).send);
  }

  const wallet = wallets.find(({ _id }) => _id === fields.walletId);
  const takenBefore = debt.wallet?._id === fields.walletId ? debt.principal : 0;
  return { fields, change, borrowed: debt.kind === 'borrow', wallets, kindCategories, wallet, takenBefore, problems, submit, saving };
}
export type DebtForm = ReturnType<typeof useDebtForm>;
