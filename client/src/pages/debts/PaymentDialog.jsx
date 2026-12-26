import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createTransaction } from '../../api/transactions.js';
import { getErrorMessage } from '../../api/axios.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDate, formatNumber, formatVnd, vndSymbol } from '../../utils/format.js';
import { INTEREST_CATEGORY_NAMES, PAYMENT_KIND_OF_DEBT } from '../../utils/debts.js';
import { activeWallets, defaultWalletId } from '../../utils/wallets.js';
import { fromDateInput, toDateInput, todayInput } from '../../utils/vnDate.js';
import Modal from '../../components/Modal/Modal.jsx';
import Button from '../../components/Button/Button.jsx';
import Alert from '../../components/Alert/Alert.jsx';
import OverAvailableNote from '../../components/OverAvailableNote/OverAvailableNote.jsx';
import Select from '../../components/Select/Select.jsx';
import DatePicker from '../../components/DatePicker/DatePicker.jsx';
// Same fields as the "Add transaction" dialog, so it uses the same styles
import fields from '../transactions/TransactionFormDialog.module.css';
import styles from './PaymentDialog.module.css';

// Pays a debt back (Trả nợ, a debt the user borrowed) or collects it (Thu nợ, a debt the user lent), with a transaction of
// the repay / collect category and the debtId, like the transaction form does. The amount cannot be more than what is
// left, nor the day before the day of the debt. Interest is never part of a payment: an amount in the interest field becomes a transaction of its own, an
// expense (Ngân hàng) for paid interest or an income (Tiền lãi) for received interest.
// categories: from GET /categories; null while they load, or when that failed (categoriesFailed, and onReloadCategories asks
// again): a payment needs its category, so it waits for them. onSaved() runs after the payment (and the interest) was saved.
export default function PaymentDialog({
  debt,
  wallets = [],
  categories,
  categoriesFailed = false,
  onReloadCategories,
  onSaved,
  onClose,
}) {
  const { t } = useTranslation();
  const paymentKind = PAYMENT_KIND_OF_DEBT[debt.kind];
  const borrowed = debt.kind === 'borrow';
  const interestType = borrowed ? 'expense' : 'income';
  const usable = activeWallets(wallets);

  // The categories of this kind of payment (the system one first), and the ones the interest can go to
  const known = categories ?? [];
  const paymentCategories = known.filter((c) => c.type === 'debt' && c.debtKind === paymentKind).sort((a, b) => b.system - a.system);
  const interestCategories = known.filter((c) => c.type === interestType);
  const defaultInterest = interestCategories.find((c) => INTEREST_CATEGORY_NAMES[interestType].includes(c.name)) ?? interestCategories[0];

  const [amount, setAmount] = useState(''); // digits only
  const [chosenWallet, setChosenWallet] = useState(null);
  const walletId = chosenWallet ?? (usable.some((w) => w._id === debt.wallet?._id) ? debt.wallet._id : defaultWalletId(wallets));
  const [chosenCategory, setChosenCategory] = useState(null);
  const categoryId = chosenCategory ?? paymentCategories[0]?._id;
  const [date, setDate] = useState(todayInput());
  const [note, setNote] = useState('');
  const [interest, setInterest] = useState(''); // digits only
  const [chosenInterestCategory, setChosenInterestCategory] = useState(null);
  const interestCategoryId = chosenInterestCategory ?? defaultInterest?._id;
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const digits = (event) => event.target.value.replace(/\D/g, '').slice(0, 12);

  async function handleSubmit(event) {
    event.preventDefault();

    // Basic checks first; the server validates again.
    const value = Number(amount);
    if (!value) return setError(t('form.enterAmount'));
    if (value > debt.remaining) return setError(t('transactions.debt.tooMuch', { amount: formatVnd(debt.remaining) }));
    if (!categories) return setError(t(categoriesFailed ? 'categories.loadFailed' : 'categories.loading'));
    if (!categoryId) return setError(t('form.chooseCategory'));
    if (!date) return setError(t('form.pickDate'));
    if (date < toDateInput(debt.date)) return setError(t('transactions.debt.tooEarly', { date: formatDate(debt.date) }));
    if (Number(interest) > 0 && !interestCategoryId) return setError(t('debts.payment.chooseInterestCategory'));

    setError('');
    setSaving(true);
    const day = fromDateInput(date);
    try {
      await createTransaction({ categoryId, debtId: debt._id, amount: value, walletId, date: day, note: note.trim() });
    } catch (err) {
      toast.error(getErrorMessage(err));
      setSaving(false);
      return;
    }
    // The payment is saved by now: interest that fails must not look like the payment failed
    if (Number(interest) > 0) {
      try {
        await createTransaction({
          categoryId: interestCategoryId,
          amount: Number(interest),
          walletId,
          date: day,
          note: t(borrowed ? 'debts.payment.interestPaidNote' : 'debts.payment.interestReceivedNote', { person: debt.person }),
        });
      } catch (err) {
        toast.error(t('debts.payment.interestFailed', { reason: getErrorMessage(err) }));
      }
    }
    onSaved();
  }

  return (
    <Modal title={t(borrowed ? 'debts.payment.titleRepay' : 'debts.payment.titleCollect', { person: debt.person })} onClose={onClose} busy={saving}>
      <form className={fields.form} onSubmit={handleSubmit} noValidate>
        <p className={styles.summary}>
          <span>{t(borrowed ? 'debts.leftToPay' : 'debts.leftToCollect')}</span>
          <strong>{formatVnd(debt.remaining)}</strong>
        </p>

        <div className={fields.field}>
          <label className={fields.label} htmlFor="payment-amount">
            {t(borrowed ? 'debts.payment.amountRepay' : 'debts.payment.amountCollect')}
          </label>
          <div className={fields.amountBox}>
            <input
              id="payment-amount"
              className={`${fields.amountInput} ${borrowed ? fields.expense : fields.income}`}
              inputMode="numeric"
              autoComplete="off"
              placeholder="0"
              data-autofocus
              value={amount ? formatNumber(Number(amount)) : ''}
              onChange={(event) => setAmount(digits(event))}
            />
            <span>{vndSymbol()}</span>
          </div>
          <button type="button" className={styles.fill} disabled={saving} onClick={() => setAmount(String(debt.remaining))}>
            {t('debts.payment.all', { amount: formatVnd(debt.remaining) })}
          </button>
          <OverAvailableNote
            wallet={usable.find((wallet) => wallet._id === walletId)}
            amount={borrowed ? Number(amount) + Number(interest) : 0}
          />
        </div>

        {usable.length > 0 && (
          <div className={fields.field}>
            <label className={fields.label} htmlFor="payment-wallet">
              {t(borrowed ? 'debts.form.walletOut' : 'debts.form.walletIn')}
            </label>
            <Select
              id="payment-wallet"
              value={walletId}
              options={usable.map((wallet) => ({ value: wallet._id, label: wallet.name }))}
              onChange={setChosenWallet}
              disabled={saving}
            />
          </div>
        )}

        {!categories && !categoriesFailed && <p className={fields.hint}>{t('categories.loading')}</p>}
        {!categories && categoriesFailed && (
          <div className={fields.failed}>
            <p className={fields.hint}>{t('categories.loadFailed')}</p>
            <Button variant="secondary" size="sm" onClick={onReloadCategories}>
              {t('common.tryAgain')}
            </Button>
          </div>
        )}

        {paymentCategories.length > 1 && (
          <div className={fields.field}>
            <label className={fields.label} htmlFor="payment-category">
              {t('common.category')}
            </label>
            <Select
              id="payment-category"
              value={categoryId}
              options={paymentCategories.map((c) => ({ value: c._id, label: c.name }))}
              onChange={setChosenCategory}
              disabled={saving}
            />
          </div>
        )}

        <div className={fields.row}>
          <div className={fields.field}>
            <label className={fields.label} htmlFor="payment-date">
              {t('common.date')}
            </label>
            <DatePicker id="payment-date" value={date} min={toDateInput(debt.date)} max={todayInput()} onChange={setDate} />
          </div>
          <div className={fields.field}>
            <label className={fields.label} htmlFor="payment-note">
              {t('common.note')}
            </label>
            <input
              id="payment-note"
              className={fields.input}
              autoComplete="off"
              placeholder={t('common.optional')}
              maxLength={200}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </div>
        </div>

        <fieldset className={`${fields.fieldset} ${styles.interest}`}>
          <legend className={fields.label}>{t(borrowed ? 'debts.payment.interestPaid' : 'debts.payment.interestReceived')}</legend>
          <div className={fields.row}>
            <div className={fields.amountBox}>
              <input
                id="payment-interest"
                aria-label={t(borrowed ? 'debts.payment.interestPaid' : 'debts.payment.interestReceived')}
                className={fields.amountInput}
                inputMode="numeric"
                autoComplete="off"
                placeholder="0"
                value={interest ? formatNumber(Number(interest)) : ''}
                onChange={(event) => setInterest(digits(event))}
              />
              <span>{vndSymbol()}</span>
            </div>
            {interestCategories.length > 0 && (
              <Select
                id="payment-interest-category"
                label={t('debts.payment.interestCategory')}
                value={interestCategoryId}
                options={interestCategories.map((c) => ({ value: c._id, label: c.name }))}
                onChange={setChosenInterestCategory}
                disabled={saving}
              />
            )}
          </div>
          <p className={fields.hint}>{t(borrowed ? 'debts.payment.interestPaidHint' : 'debts.payment.interestReceivedHint')}</p>
        </fieldset>

        {error && <Alert>{error}</Alert>}

        <div className={fields.actions}>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button needsNetwork type="submit" disabled={saving}>
            {saving ? t('common.saving') : t(borrowed ? 'debts.payBack' : 'debts.collect')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
