import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '../../api/axios.js';
import { getTags } from '../../api/tags.js';
import { createTemplate } from '../../api/templates.js';
import { createTransaction, updateTransaction } from '../../api/transactions.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useFields } from '../../hooks/useFields.js';
import { useLoad } from '../../hooks/useLoad.js';
import { useSave } from '../../hooks/useSave.js';
import { amountTone, moneyDirection } from '../../utils/transactionKinds.js';
import { fromDateInput, toDateInput, todayInput } from '../../utils/vnDate.js';
import { defaultWalletId } from '../../utils/wallets.js';
import { useDebtPayment } from './useDebtPayment.js';

// The longest name of a template that the API accepts
export const MAX_TEMPLATE_NAME = 40;

// The fields of the transaction that is edited, or of a new one: an expense of today
const startFields = (transaction) => ({
  // A debt transaction is shown on the side its money goes: money in with the income, money out with the expenses
  type: transaction ? amountTone(transaction) : 'expense',
  amount: transaction ? String(transaction.amount) : '', // digits only
  categoryId: transaction?.category?._id ?? '',
  debtId: transaction?.debt?._id ?? '',
  walletId: transaction?.wallet?._id,
  date: transaction ? toDateInput(transaction.date) : todayInput(),
  note: transaction?.note ?? '',
  tags: transaction?.tags ?? [],
  saveTemplate: false,
  templateName: '',
});

// What the edited transaction already took out of a wallet, below 0 when it put money in
function takenOutOf(walletId, transaction) {
  if (!transaction || transaction.wallet?._id !== walletId) return 0;
  return moneyDirection(transaction) === 'in' ? -transaction.amount : transaction.amount;
}

// The state of TransactionFormDialog: the fields, their checks and the requests.
// - change({ note: 'Lunch' }) changes one or more fields. The type and the category have a function of their own, because
//   other fields depend on them.
// - wallet is the chosen one, takenBefore what the edited transaction already took out of it (see OverAvailableNote).
// - payment: which debt is paid back, for a debt payment (see useDebtPayment).
// - canBeTemplate: whether "Save as template" is offered.
export function useTransactionForm({ transaction, categories, wallets, onSaved }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { saving, error, setError, save } = useSave(onSaved);
  const [chosen, change] = useFields(() => startFields(transaction));
  // A new transaction is in the default wallet until the user chooses one (the list can arrive later than the dialog)
  const fields = { ...chosen, walletId: chosen.walletId ?? defaultWalletId(wallets) };

  const category = categories.find((option) => option._id === fields.categoryId);
  const wallet = wallets.find((option) => option._id === fields.walletId);
  const payment = useDebtPayment({ transaction, category, debtId: fields.debtId });
  // The tags used before, offered as suggestions. If they cannot be loaded the box simply has none.
  const { data } = useLoad(() => getTags().catch(() => []), []);
  const knownTags = data ?? [];
  // A template makes an income or an expense with one click: a debt payment needs its debt, so it has none
  const canBeTemplate = transaction?.type !== 'debt' && category?.type !== 'debt';

  // The categories shown depend on the type, so changing the type clears the chosen category and debt.
  function changeType(type) {
    change({ type, categoryId: '', debtId: '' });
  }

  // Between two debt categories the chosen debt stays; a usual category has none
  function chooseCategory(categoryId) {
    const isDebt = categories.some((option) => option._id === categoryId && option.type === 'debt');
    change(isDebt ? { categoryId } : { categoryId, debtId: '' });
  }

  // The transaction is saved by now. A template that fails must not look like the transaction failed.
  async function addTemplate(saved, { categoryId, amount, note }) {
    try {
      const name = fields.templateName.trim() || note || saved.category.name;
      await createTemplate({ name: name.slice(0, MAX_TEMPLATE_NAME), categoryId, amount, note });
      toast.success(t('transactions.templateSaved'));
    } catch (err) {
      toast.error(t('transactions.templateFailed', { reason: getErrorMessage(err) }));
    }
  }

  function submit() {
    const { categoryId, debtId, walletId, date, note, tags } = fields;
    const amount = Number(fields.amount);
    // Basic checks first; the server validates again.
    if (!amount) return setError(t('form.enterAmount'));
    if (!categoryId) return setError(t('form.chooseCategory'));
    const problem = payment.problem(amount, date);
    if (problem) return setError(problem);

    const data = { categoryId, amount, note: note.trim(), tags };
    if (walletId) data.walletId = walletId;
    // A new payment names its debt; an edit sends it only when it moves to another debt
    if (payment.kind && debtId !== transaction?.debt?._id) data.debtId = debtId;
    // An edit sends the date only if it changed, so an untouched date keeps its original time.
    if (!transaction || date !== toDateInput(transaction.date)) data.date = fromDateInput(date);

    save(async () => {
      const saved = await (transaction ? updateTransaction(transaction._id, data) : createTransaction(data));
      if (fields.saveTemplate && canBeTemplate) await addTemplate(saved, data);
      return saved;
    });
  }

  const takenBefore = takenOutOf(fields.walletId, transaction);
  return { fields, change, changeType, chooseCategory, wallet, takenBefore, payment, knownTags, canBeTemplate, submit, saving, error };
}
