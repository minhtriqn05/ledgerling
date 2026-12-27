import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '../../api/client.ts';
import { createTransaction, type NewTransaction } from '../../api/transactions.ts';
import type { Category, Debt, Wallet } from '../../api/types.ts';
import { useToast } from '../../context/ToastContext.tsx';
import { useDraftFields } from '../../hooks/useDraft.ts';
import { useSave } from '../../hooks/useSave.ts';
import { INTEREST_CATEGORY_NAMES, PAYMENT_KIND_OF_DEBT } from '../../utils/debts.ts';
import { formatDate, formatVnd } from '../../utils/format.ts';
import { fromDateInput, toDateInput, todayInput } from '../../utils/vnDate.ts';
import { activeWallets, defaultWalletId } from '../../utils/wallets.ts';

// The wallet and the categories are only here once the user chose others
interface PaymentFields {
  amount: string;
  date: string;
  note: string;
  interest: string;
  walletId?: string;
  categoryId?: string;
  interestCategoryId?: string;
}

interface PaymentFormOptions {
  debt: Debt;
  wallets: Wallet[];
  categories: Category[] | null;
  onSaved: () => void;
}

// The two amounts hold digits only
const startFields = (): PaymentFields => ({ amount: '', date: todayInput(), note: '', interest: '' });

// The state of PaymentDialog: the fields, their checks and the requests.
// - change({ note: 'First part' }) changes one or more fields.
// - usable: the wallets that take money. wallet is the chosen one.
// - paymentCategories: the categories of this kind of payment, the system one (Trả nợ / Thu nợ) first.
// - interestCategories: the ones the interest can go to, expense for paid interest and income for received interest.
export function usePaymentForm({ debt, wallets, categories, onSaved }: PaymentFormOptions) {
  const { t } = useTranslation();
  const toast = useToast();
  const { saving, save } = useSave(onSaved);
  const [chosen, change] = useDraftFields(`payment.${debt._id}`, startFields, saving);

  const borrowed = debt.kind === 'borrow';
  const interestType = borrowed ? 'expense' : 'income';
  const usable = activeWallets(wallets);
  const paymentCategories = (categories ?? [])
    .filter((category) => category.debtKind === PAYMENT_KIND_OF_DEBT[debt.kind])
    .sort((a, b) => Number(b.system) - Number(a.system));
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

  const amount = Number(fields.amount);
  const interest = Number(fields.interest);
  const tooMuch = amount > debt.remaining ? t('transactions.debt.tooMuch', { amount: formatVnd(debt.remaining) }) : '';
  const tooEarly = fields.date < toDateInput(debt.date);
  const problems = {
    amount: amount ? tooMuch : t('form.enterAmount'),
    date: tooEarly ? t('transactions.debt.tooEarly', { date: formatDate(debt.date) }) : '',
    interest: interest && !fields.interestCategoryId ? t('debts.payment.chooseInterestCategory') : '',
  };

  // The payment is saved by now. Interest that fails must not look like the payment failed.
  async function addInterest(data: Omit<NewTransaction, 'note'>) {
    const note = t(borrowed ? 'debts.payment.interestPaidNote' : 'debts.payment.interestReceivedNote', { person: debt.person });
    try {
      await createTransaction({ ...data, note });
    } catch (err) {
      toast.error(t('debts.payment.interestFailed', { reason: getErrorMessage(err) }));
    }
  }

  function submit() {
    const { categoryId, interestCategoryId, walletId, note } = fields;
    const date = fromDateInput(fields.date);
    save(async () => {
      // Both categories are there: the button waits for the list, and an interest without a category is a problem of the form
      await createTransaction({ categoryId: categoryId!, debtId: debt._id, amount, walletId, date, note: note.trim() });
      if (interest) await addInterest({ categoryId: interestCategoryId!, amount: interest, walletId, date });
    });
  }

  return { borrowed, fields, change, usable, wallet, paymentCategories, interestCategories, problems, submit, saving };
}
