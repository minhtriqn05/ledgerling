import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '../../api/client.ts';
import { createTemplate } from '../../api/templates.ts';
import { createTransaction, updateTransaction, type NewTransaction } from '../../api/transactions.ts';
import type { Category, Transaction, Wallet } from '../../api/types.ts';
import { seenVersion } from '../../api/versions.ts';
import { useToast } from '../../context/ToastContext.tsx';
import { joined } from '../../data/patch.ts';
import { allTags } from '../../data/queries.ts';
import { savedPayment } from '../../data/transactions.ts';
import { useAnswer, type useChoices } from '../../data/useAnswer.ts';
import { useDraftFields } from '../../hooks/useDraft.ts';
import { useSave } from '../../hooks/useSave.ts';
import { added, edited } from '../../outbox/actions.ts';
import type { Row } from '../../outbox/entry.ts';
import { chosenIn } from '../../utils/chosen.ts';
import { moneyDirection } from '../../utils/moneyDirection.ts';
import { amountTone } from '../../utils/transactionKinds.ts';
import { fromDateInput, toDateInput, todayInput } from '../../utils/vnDate.ts';
import { defaultWalletId } from '../../utils/wallets.ts';
import type { Place } from './transactionFilters.ts';
import { useDebtPayment, type ChosenCategory } from './useDebtPayment.ts';

// The longest name of a template that the API accepts
export const MAX_TEMPLATE_NAME = 40;

// The fields of the transaction that is edited, or of a new one: an expense of today
const startFields = (transaction: Transaction | null) => ({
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

export type TransactionFields = ReturnType<typeof startFields>;

// What the edited transaction already took out of a wallet, below 0 when it put money in
function takenOutOf(walletId: string | undefined, transaction: Transaction | null) {
  if (!transaction || transaction.wallet?._id !== walletId) return 0;
  return moneyDirection(transaction) === 'in' ? -transaction.amount : transaction.amount;
}

// The fields as the API wants them
function toRequest(
  { categoryId, debtId, walletId, amount, date, note, tags }: TransactionFields,
  transaction: Transaction | null,
  isPayment: boolean
) {
  const data: NewTransaction = { categoryId, amount: Number(amount), note: note.trim(), tags };
  if (walletId) data.walletId = walletId;
  // A new payment names its debt; an edit sends it only when it moves to another debt
  if (isPayment && debtId !== transaction?.debt?._id) data.debtId = debtId;
  // An edit sends the date only if it changed, so an untouched date keeps its original time.
  if (!transaction || date !== toDateInput(transaction.date)) data.date = fromDateInput(date);
  return data;
}

// A debt payment asks the API; anything else can wait on the device
function savingOf(transaction: Transaction | null, row: Parameters<typeof added>[0], data: NewTransaction, isPayment: boolean) {
  if (!isPayment) return transaction ? edited(transaction, row, data) : added(row, data);
  return savedPayment(row as Partial<Transaction>, () =>
    transaction ? updateTransaction(transaction._id, { ...data, version: seenVersion(transaction) }) : createTransaction(data)
  );
}

// Keeps a saved transaction as a chip of Quick add. When that fails it must not look like the transaction failed.
function useAddTemplate() {
  const { t } = useTranslation();
  const toast = useToast();

  return async function addTemplate(name: string, { categoryId, amount, note }: NewTransaction) {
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
export interface TransactionFormOptions {
  transaction: Transaction | null;
  categories: ReturnType<typeof useChoices<Category>>;
  wallets: Wallet[];
  onShow: (row: Place) => () => void;
  onSaved: (saved: Row) => void;
}

export function useTransactionForm({ transaction, categories, wallets, onShow, onSaved }: TransactionFormOptions) {
  const { t } = useTranslation();
  const addTemplate = useAddTemplate();
  const { saving, away, save } = useSave(onSaved);
  const [chosen, change] = useDraftFields(`transaction.${transaction?._id ?? 'new'}`, () => startFields(transaction), saving);
  // A new transaction is in the default wallet until the user chooses one (the list can arrive later than the dialog)
  const fields = { ...chosen, walletId: chosen.walletId ?? defaultWalletId(wallets) };

  const category = chosenIn<ChosenCategory>(categories.data, fields.categoryId, transaction?.category);
  // A transaction has only a summary of its wallet: without its numbers OverAvailableNote says nothing
  const wallet = chosenIn<Wallet>(wallets, fields.walletId, transaction?.wallet as Wallet | undefined);
  const payment = useDebtPayment({ transaction, category, debtId: fields.debtId });
  // The tags used before, offered as suggestions. If they cannot be loaded the box simply has none.
  const knownTags = useAnswer(allTags).data ?? [];
  // A template makes an income or an expense with one click: a debt payment needs its debt, so it has none
  const needsNetwork = Boolean(payment.kind) || transaction?.type === 'debt';
  const canBeTemplate = transaction?.type !== 'debt' && category?.type !== 'debt';

  // The categories shown depend on the type, so changing the type clears the chosen category and debt.
  function changeType(type: TransactionFields['type']) {
    change({ type, categoryId: '', debtId: '' });
  }

  // Between two debt categories the chosen debt stays; a usual category has none
  function chooseCategory(categoryId: string) {
    const isDebt = chosenIn(categories.data, categoryId)?.type === 'debt';
    change(isDebt ? { categoryId } : { categoryId, debtId: '' });
  }

  const problems: Partial<Record<string, string>> = {
    categoryId: category ? '' : t('form.chooseCategory'),
    ...payment.problemsOf(Number(fields.amount), fields.date),
  };
  if (!Number(fields.amount)) problems.amount = t('form.enterAmount');

  function submit() {
    const data = toRequest(fields, transaction, Boolean(payment.kind));
    // Nothing is sent without a category (problems above). Until the list of them is there, that of an edited transaction is
    // only a summary: then it is still what it was.
    const type = category!.type ?? transaction?.type;
    // A usual category has null for its debt kind, which the lists read like none
    const kind = (category!.debtKind === undefined ? transaction?.debtKind : category!.debtKind) as Transaction['debtKind'];
    const row = { ...transaction, ...data, type: type as Transaction['type'], debtKind: kind, category: category!, wallet: wallet ?? undefined, debt: payment.debt ?? transaction?.debt };
    const { send, show } = savingOf(transaction, row, data, needsNetwork);

    async function sendAll() {
      const saved = await send();
      if (fields.saveTemplate && canBeTemplate) await addTemplate(fields.templateName.trim() || data.note || category!.name, data);
      return saved;
    }
    save(sendAll, () => {
      // A new row has its date in data, an edited one had it before
      const goBack = onShow(row as Place);
      return joined(show(), goBack);
    });
  }

  const takenBefore = takenOutOf(fields.walletId, transaction);
  return {
    fields, change, changeType, chooseCategory, wallet, takenBefore, payment, knownTags, canBeTemplate, problems, submit, saving, away, needsNetwork,
  };
}
