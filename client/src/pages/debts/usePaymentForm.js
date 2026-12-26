import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '../../api/axios.js';
import { createTransaction } from '../../api/transactions.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useFields } from '../../hooks/useFields.js';
import { useSave } from '../../hooks/useSave.js';
import { INTEREST_CATEGORY_NAMES, PAYMENT_KIND_OF_DEBT } from '../../utils/debts.js';
import { formatDate, formatVnd } from '../../utils/format.js';
import { fromDateInput, toDateInput, todayInput } from '../../utils/vnDate.js';
import { activeWallets, defaultWalletId } from '../../utils/wallets.js';

// The two amounts hold digits only
const startFields = () => ({ amount: '', date: todayInput(), note: '', interest: '' });

// The state of PaymentDialog: the fields, their checks and the requests.
// - change({ note: 'First part' }) changes one or more fields.
// - usable: the wallets that take money. wallet is the chosen one.
// - paymentCategories: the categories of this kind of payment, the system one (Trả nợ / Thu nợ) first.
// - interestCategories: the ones the interest can go to, expense for paid interest and income for received interest.
export function usePaymentForm({ debt, wallets, categories, categoriesFailed, onSaved }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [chosen, change] = useFields(startFields);
  const { saving, error, setError, save } = useSave(onSaved);

  const borrowed = debt.kind === 'borrow';
  const interestType = borrowed ? 'expense' : 'income';
  const usable = activeWallets(wallets);
  const paymentCategories = (categories ?? [])
    .filter((category) => category.debtKind === PAYMENT_KIND_OF_DEBT[debt.kind])
    .sort((a, b) => b.system - a.system);
  const interestCategories = (categories ?? []).filter((category) => category.type === interestType);

  // Until the user chooses others: the wallet of the debt (the default one when that is archived) and the usual categories
  const ownWallet = usable.find((option) => option._id === debt.wallet?._id);
  const usualInterest = interestCategories.find((category) => INTEREST_CATEGORY_NAMES[interestType].includes(category.name));
  const fields = {
    walletId: ownWallet?._id ?? defaultWalletId(usable),
    categoryId: paymentCategories[0]?._id,
    interestCategoryId: (usualInterest ?? interestCategories[0])?._id,
    ...chosen,
  };
  const wallet = usable.find((option) => option._id === fields.walletId);

  // The payment is saved by now. Interest that fails must not look like the payment failed.
  async function addInterest(data) {
    try {
      const note = t(borrowed ? 'debts.payment.interestPaidNote' : 'debts.payment.interestReceivedNote', { person: debt.person });
      await createTransaction({ ...data, note });
    } catch (err) {
      toast.error(t('debts.payment.interestFailed', { reason: getErrorMessage(err) }));
    }
  }

  function submit() {
    const { categoryId, interestCategoryId, walletId, note } = fields;
    const amount = Number(fields.amount);
    const interest = Number(fields.interest);
    // Basic checks first; the server validates again. Every account has a category for each kind of payment, so once the
    // categories are there, one is chosen.
    if (!amount) return setError(t('form.enterAmount'));
    if (amount > debt.remaining) return setError(t('transactions.debt.tooMuch', { amount: formatVnd(debt.remaining) }));
    if (!categories) return setError(t(categoriesFailed ? 'categories.loadFailed' : 'categories.loading'));
    if (fields.date < toDateInput(debt.date)) return setError(t('transactions.debt.tooEarly', { date: formatDate(debt.date) }));
    if (interest && !interestCategoryId) return setError(t('debts.payment.chooseInterestCategory'));

    const date = fromDateInput(fields.date);
    save(async () => {
      await createTransaction({ categoryId, debtId: debt._id, amount, walletId, date, note: note.trim() });
      if (interest) await addInterest({ categoryId: interestCategoryId, amount: interest, walletId, date });
    });
  }

  return { borrowed, fields, change, usable, wallet, paymentCategories, interestCategories, submit, saving, error };
}
