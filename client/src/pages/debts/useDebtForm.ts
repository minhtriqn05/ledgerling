import { useTranslation } from 'react-i18next';
import { createDebt, updateDebt } from '../../api/debts.ts';
import type { BodyOf, Category, Debt, Wallet } from '../../api/types.ts';
import { seenVersion } from '../../api/versions.ts';
import { debtsInOrder } from '../../data/order.ts';
import { savedIn } from '../../data/patch.ts';
import { allDebts } from '../../data/queries.ts';
import { useDraftFields } from '../../hooks/useDraft.ts';
import { useSave } from '../../hooks/useSave.ts';
import { formatVnd } from '../../utils/format.ts';
import { fromDateInput, toDateInput, todayInput } from '../../utils/vnDate.ts';
import { defaultWalletId } from '../../utils/wallets.ts';

interface DebtFormOptions {
  debt: Debt | null | undefined;
  kind: Debt['kind'];
  wallets: Wallet[];
  categories: Category[];
  onSaved: (debt: Debt) => void;
}

// The fields of the debt that is edited, or of a new one of this kind that starts today
const startFields = (debt: Debt | null | undefined, kind: Debt['kind']) => ({
  kind: debt?.kind ?? kind,
  person: debt?.person ?? '',
  amount: debt ? String(debt.principal) : '', // digits only
  walletId: debt?.wallet?._id,
  categoryId: debt?.category?._id,
  date: debt ? toDateInput(debt.date) : todayInput(),
  dueDate: debt?.dueDate ? toDateInput(debt.dueDate) : '', // '' = the debt has none
  note: debt?.note ?? '',
});

// The state of DebtFormDialog: the fields, their checks and the request.
// - change({ note: 'Repairs' }) changes one or more fields. The kind has a function of its own, because the category
//   depends on it.
// - kindCategories: the debt categories of the kind, the system one (Đi vay / Cho vay) and the user's own.
// - wallet is the chosen one, takenBefore what the edited debt already took out of it (see OverAvailableNote).
export function useDebtForm({ debt, kind: startKind, wallets, categories, onSaved }: DebtFormOptions) {
  const { t } = useTranslation();
  const { saving, save } = useSave(onSaved);
  const [chosen, change] = useDraftFields(`debt.${debt?._id ?? 'new'}`, () => startFields(debt, startKind), saving);

  const kindCategories = categories.filter((category) => category.debtKind === chosen.kind);
  // A new debt has the default wallet and the system category until the user chooses others. While the lists load, or when
  // that failed, they are undefined and the server chooses the same ones.
  const fields = {
    ...chosen,
    walletId: chosen.walletId ?? defaultWalletId(wallets),
    categoryId: chosen.categoryId ?? kindCategories.find((category) => category.system)?._id,
  };

  // A category belongs to one kind, so another kind starts with its own system category
  function changeKind(kind: Debt['kind']) {
    change({ kind, categoryId: undefined });
  }

  const amount = Number(fields.amount);
  const belowPaid = debt && amount < debt.paid ? t('debts.form.belowPaid', { amount: formatVnd(debt.paid) }) : '';
  const problems = {
    person: fields.person.trim() ? '' : t(`debts.form.enterPerson.${fields.kind}`),
    amount: amount ? belowPaid : t('form.enterAmount'),
    // Same format, so comparing the strings compares the days
    dueDate: fields.dueDate && fields.dueDate < fields.date ? t('errors.DUE_BEFORE_DATE') : '',
  };

  function submit() {
    const { kind, person, walletId, categoryId, date, dueDate, note } = fields;
    // What a new debt and an edited one have in common
    const data: BodyOf<'PATCH /debts/{id}'> & { person: string; amount: number } = {
      person: person.trim(),
      amount,
      note: note.trim(),
      dueDate: dueDate || null,
    };
    if (walletId) data.walletId = walletId;
    if (categoryId && categoryId !== debt?.category?._id) data.categoryId = categoryId;
    // An edit sends the date only if it changed, so an untouched date keeps its original time.
    if (!debt || date !== toDateInput(debt.date)) data.date = fromDateInput(date);
    const request = () => (debt ? updateDebt(debt._id, { ...data, version: seenVersion(debt) }) : createDebt({ ...data, kind }));
    save(savedIn(allDebts.key, debt ?? {}, request, debtsInOrder).send);
  }

  const wallet = wallets.find((option) => option._id === fields.walletId);
  const takenBefore = debt && debt.wallet?._id === fields.walletId ? debt.principal : 0;
  return { fields, change, changeKind, kindCategories, wallet, takenBefore, problems, submit, saving };
}
