import { useTranslation } from 'react-i18next';
import type { Category, Debt, Wallet } from '../../api/types.ts';
import { formatVnd } from '../../utils/format.ts';
import { toDateInput, todayInput } from '../../utils/vnDate.ts';
import AmountField from '../../components/Form/AmountField.tsx';
import DateField from '../../components/Form/DateField.tsx';
import FieldRow from '../../components/Form/FieldRow.tsx';
import FormDialog from '../../components/Form/FormDialog.tsx';
import Hint from '../../components/Form/Hint.tsx';
import NoteField from '../../components/Form/NoteField.tsx';
import RetryHint from '../../components/Form/RetryHint.tsx';
import WalletField from '../../components/Form/WalletField.tsx';
import OverAvailableNote from '../../components/OverAvailableNote/OverAvailableNote.tsx';
import DebtCategoryField from './DebtCategoryField.tsx';
import InterestFields from './InterestFields.tsx';
import { usePaymentForm } from './usePaymentForm.ts';
import styles from './PaymentDialog.module.css';

// The amount paid back, with a button that fills in all that is left. The warning counts the interest too: both leave the
// same wallet.
function PaymentAmountField({ debt, form }: { debt: Debt; form: ReturnType<typeof usePaymentForm> }) {
  const { t } = useTranslation();
  const { fields, change, borrowed } = form;
  return (
    <AmountField
      name="amount"
      label={t(borrowed ? 'debts.payment.amountRepay' : 'debts.payment.amountCollect')}
      tone={borrowed ? 'expense' : 'income'}
      data-autofocus
      value={fields.amount}
      onChange={(amount) => change({ amount })}
    >
      <button
        type="button"
        className={styles.fill}
        disabled={form.saving}
        onClick={() => change({ amount: String(debt.remaining) })}
      >
        {t('debts.payment.all', { amount: formatVnd(debt.remaining) })}
      </button>
      <OverAvailableNote wallet={form.wallet} amount={borrowed ? Number(fields.amount) + Number(fields.interest) : 0} />
    </AmountField>
  );
}

interface PaymentDialogProps {
  debt: Debt;
  wallets?: Wallet[];
  categories: Category[] | null;
  categoriesFailed?: boolean;
  onReloadCategories: () => unknown;
  onSaved: () => void;
  onClose: () => void;
}

// Pays a debt back (Trả nợ, a debt the user borrowed) or collects it (Thu nợ, a debt the user lent), with a transaction of
// the repay / collect category and the debtId, like the transaction form does. The amount cannot be more than what is
// left, nor the day before the day of the debt. Interest is never part of a payment: an amount in the interest field
// becomes a transaction of its own, an expense (Ngân hàng) for paid interest or an income (Tiền lãi) for received interest.
// categories: from GET /categories; null while they load, or when that failed (categoriesFailed, and onReloadCategories asks
// again): a payment needs its category, so the button waits for them. onSaved() runs after the payment (and the interest) was saved.
export default function PaymentDialog({
  debt,
  wallets = [],
  categories,
  categoriesFailed = false,
  onReloadCategories,
  onSaved,
  onClose,
}: PaymentDialogProps) {
  const { t } = useTranslation();
  const form = usePaymentForm({ debt, wallets, categories, onSaved });
  const { fields, change, borrowed, saving } = form;

  return (
    <FormDialog
      title={t(borrowed ? 'debts.payment.titleRepay' : 'debts.payment.titleCollect', { person: debt.person })}
      saving={saving}
      problems={form.problems}
      submitLabel={t(borrowed ? 'debts.payBack' : 'debts.collect')}
      canSubmit={Boolean(categories)}
      whyNetwork={t('offline.debtWhy')}
      onSubmit={form.submit}
      onClose={onClose}
    >
      <p className={styles.summary}>
        <span>{t(borrowed ? 'debts.payable' : 'debts.receivable')}</span>
        <strong>{formatVnd(debt.remaining)}</strong>
      </p>
      <PaymentAmountField debt={debt} form={form} />
      <WalletField
        label={t(borrowed ? 'debts.form.walletOut' : 'debts.form.walletIn')}
        wallets={form.usable}
        value={fields.walletId}
        onChange={(walletId) => change({ walletId })}
        disabled={saving}
      />
      {!categories && !categoriesFailed && <Hint>{t('categories.loading')}</Hint>}
      {!categories && categoriesFailed && <RetryHint onRetry={onReloadCategories}>{t('categories.loadFailed')}</RetryHint>}
      <DebtCategoryField
        categories={form.paymentCategories}
        value={fields.categoryId}
        onChange={(categoryId) => change({ categoryId })}
        disabled={saving}
      />
      <FieldRow>
        <DateField
          name="date"
          label={t('common.date')}
          min={toDateInput(debt.date)}
          max={todayInput()}
          value={fields.date}
          onChange={(date) => change({ date })}
        />
        <NoteField value={fields.note} onChange={(note) => change({ note })} />
      </FieldRow>
      <InterestFields borrowed={borrowed} categories={form.interestCategories} fields={fields} change={change} disabled={saving} />
    </FormDialog>
  );
}
