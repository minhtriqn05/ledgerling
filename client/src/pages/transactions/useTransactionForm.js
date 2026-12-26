import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '../../api/client.js';
import { createTemplate } from '../../api/templates.js';
import { createTransaction, updateTransaction } from '../../api/transactions.js';
import { seenVersion } from '../../api/versions.js';
import { useToast } from '../../context/ToastContext.jsx';
import { joined } from '../../data/patch.js';
import { allTags } from '../../data/queries.js';
import { savedTransaction } from '../../data/transactions.js';
import { useAnswer } from '../../data/useAnswer.js';
import { useFields } from '../../hooks/useFields.js';
import { useSave } from '../../hooks/useSave.js';
import { chosenIn } from '../../utils/chosen.js';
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

// The fields as the API wants them
function toRequest({ categoryId, debtId, walletId, amount, date, note, tags }, transaction, isPayment) {
  const data = { categoryId, amount: Number(amount), note: note.trim(), tags };
  if (walletId) data.walletId = walletId;
  // A new payment names its debt; an edit sends it only when it moves to another debt
  if (isPayment && debtId !== transaction?.debt?._id) data.debtId = debtId;
  // An edit sends the date only if it changed, so an untouched date keeps its original time.
  if (!transaction || date !== toDateInput(transaction.date)) data.date = fromDateInput(date);
  return data;
}

// Keeps a saved transaction as a chip of Quick add. When that fails it must not look like the transaction failed.
function useAddTemplate() {
  const { t } = useTranslation();
  const toast = useToast();

  return async function addTemplate(name, { categoryId, amount, note }) {
    try {
      await createTemplate({ name: name.slice(0, MAX_TEMPLATE_NAME), categoryId, amount, note });
      toast.success(t('transactions.templateSaved'));
    } catch (err) {
      toast.error(t('transactions.templateFailed', { reason: getErrorMessage(err) }));
    }
  };
}

// The state of TransactionFormDialog: the fields, their checks and the requests.
// - change({ note: 'Lunch' }) changes one or more fields. The type and the category have a function of their own, because
//   other fields depend on them.
// - wallet is the chosen one, takenBefore what the edited transaction already took out of it (see OverAvailableNote).
// - payment: which debt is paid back, for a debt payment (see useDebtPayment).
// - canBeTemplate: whether "Save as template" is offered.
export function useTransactionForm({ transaction, categories, wallets, onShow, onSaved }) {
  const { t } = useTranslation();
  const addTemplate = useAddTemplate();
  const { saving, away, save } = useSave(onSaved);
  const [chosen, change] = useFields(() => startFields(transaction));
  // A new transaction is in the default wallet until the user chooses one (the list can arrive later than the dialog)
  const fields = { ...chosen, walletId: chosen.walletId ?? defaultWalletId(wallets) };

  const category = chosenIn(categories.data, fields.categoryId, transaction?.category);
  const wallet = chosenIn(wallets, fields.walletId, transaction?.wallet);
  const payment = useDebtPayment({ transaction, category, debtId: fields.debtId });
  // The tags used before, offered as suggestions. If they cannot be loaded the box simply has none.
  const knownTags = useAnswer(allTags).data ?? [];
  // A template makes an income or an expense with one click: a debt payment needs its debt, so it has none
  const canBeTemplate = transaction?.type !== 'debt' && category?.type !== 'debt';

  // The categories shown depend on the type, so changing the type clears the chosen category and debt.
  function changeType(type) {
    change({ type, categoryId: '', debtId: '' });
  }

  // Between two debt categories the chosen debt stays; a usual category has none
  function chooseCategory(categoryId) {
    const isDebt = chosenIn(categories.data, categoryId)?.type === 'debt';
    change(isDebt ? { categoryId } : { categoryId, debtId: '' });
  }

  const problems = { categoryId: category ? '' : t('form.chooseCategory'), ...payment.problemsOf(Number(fields.amount), fields.date) };
  if (!Number(fields.amount)) problems.amount = t('form.enterAmount');

  function submit() {
    const data = toRequest(fields, transaction, Boolean(payment.kind));
    const { type, debtKind } = category;
    const row = { ...transaction, ...data, type, debtKind, category, wallet, debt: payment.debt ?? transaction?.debt };
    const request = () =>
      transaction ? updateTransaction(transaction._id, { ...data, version: seenVersion(transaction) }) : createTransaction(data);
    const { send, show } = savedTransaction(row, request);

    async function sendAll() {
      const saved = await send();
      if (fields.saveTemplate && canBeTemplate) await addTemplate(fields.templateName.trim() || data.note || category.name, data);
      return saved;
    }
    save(sendAll, () => {
      const goBack = onShow(row);
      return joined(show(), goBack);
    });
  }

  const takenBefore = takenOutOf(fields.walletId, transaction);
  return {
    fields, change, changeType, chooseCategory, wallet, takenBefore, payment, knownTags, canBeTemplate, problems, submit, saving, away,
  };
}
