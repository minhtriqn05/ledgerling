import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { addContribution } from '../../api/goals.js';
import { getErrorMessage } from '../../api/axios.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatNumber, formatVnd, vndSymbol } from '../../utils/format.js';
import { activeWallets, defaultWalletId } from '../../utils/wallets.js';
import { todayInput } from '../../utils/vnDate.js';
import Modal from '../../components/Modal/Modal.jsx';
import Button from '../../components/Button/Button.jsx';
import Alert from '../../components/Alert/Alert.jsx';
import Select from '../../components/Select/Select.jsx';
// Same fields as the "Add transaction" dialog, so it uses the same styles
import styles from '../transactions/TransactionFormDialog.module.css';
import DatePicker from '../../components/DatePicker/DatePicker.jsx';

// "Set money aside" (mode 'add') or "Take money back" (mode 'withdraw') for a savings goal.
// - Setting money aside asks for the account it comes from (with the money available there), the amount, the savings goal
//   that receives it, the day and a note. The money stays in the account but is no longer available there, and it shows
//   in the expenses as a savings line. The amount cannot be more than what the account has available.
// - Taking money back asks for an account that holds money of this goal; the amount cannot be more than that.
// The server gets a positive amount for a deposit and a negative one for a withdrawal.
// goal: the goal it opens with (null: the user chooses, from `goals`). wallets: from GET /wallets, with `available`; null
// while they load, or when that failed (walletsFailed, and onReloadWallets asks again).
// onSaved(goal) receives the goal returned by the API, with its new saved amount.
export default function MoneyDialog({ goal, goals = [], wallets, walletsFailed = false, onReloadWallets, mode, onSaved, onClose }) {
  const { t } = useTranslation();
  const isWithdraw = mode === 'withdraw';

  const [goalId, setGoalId] = useState(goal?._id ?? '');
  const current = goals.find((g) => g._id === goalId) ?? (goal?._id === goalId ? goal : null);
  // A deposit comes from an account that takes new money; a withdrawal goes back to one that holds money of the goal
  const choices = isWithdraw
    ? (current?.wallets ?? []).map((entry) => ({ ...entry.wallet, held: entry.saved }))
    : activeWallets(wallets ?? []);
  const [chosenWallet, setChosenWallet] = useState(null);
  const walletId = choices.some((w) => w._id === chosenWallet) ? chosenWallet : isWithdraw ? choices[0]?._id : defaultWalletId(choices);
  const wallet = choices.find((w) => w._id === walletId);
  // What this request may be at most
  const limit = isWithdraw ? (wallet?.held ?? 0) : (wallet?.available ?? wallet?.balance ?? 0);

  const [amount, setAmount] = useState(''); // digits only
  const [date, setDate] = useState(todayInput());
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  // VND has no decimals: keep only the digits (the box shows them with dots: 500.000).
  function changeAmount(event) {
    setAmount(event.target.value.replace(/\D/g, '').slice(0, 12));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    // Basic checks first; the server validates again.
    const value = Number(amount);
    if (!current) return setError(t('goals.chooseGoal'));
    if (!walletId) return setError(t('goals.chooseWallet'));
    if (!value) return setError(t('form.enterAmount'));
    if (value > limit) {
      return setError(t(isWithdraw ? 'goals.withdrawMax' : 'goals.depositMax', { amount: formatVnd(Math.max(limit, 0)) }));
    }
    if (!date) return setError(t('form.pickDate'));

    setError('');
    setSaving(true);
    try {
      const saved = await addContribution(current._id, { amount: isWithdraw ? -value : value, walletId, note: note.trim(), date });
      // The page closes the dialog and updates the list.
      onSaved(saved);
    } catch (err) {
      toast.error(getErrorMessage(err));
      setSaving(false);
    }
  }

  // Instead of the list of accounts, when there is none to choose from
  function renderNoChoice() {
    if (isWithdraw) return <p className={styles.hint}>{t('goals.nothingToWithdraw')}</p>;
    if (wallets) return <p className={styles.hint}>{t('goals.noWallet')}</p>;
    if (!walletsFailed) return <p className={styles.hint}>{t('wallets.loading')}</p>;
    return (
      <div className={styles.failed}>
        <p className={styles.hint}>{t('wallets.loadFailed')}</p>
        <Button variant="secondary" size="sm" onClick={onReloadWallets}>
          {t('common.tryAgain')}
        </Button>
      </div>
    );
  }

  const walletLabel = (w) =>
    isWithdraw
      ? t('goals.walletHeld', { name: w.name, amount: formatVnd(w.held) })
      : t('goals.walletAvailable', { name: w.name, amount: formatVnd(w.available ?? w.balance) });

  return (
    <Modal title={isWithdraw ? t('goals.withdrawMoney') : t('goals.addMoney')} onClose={onClose} busy={saving}>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {goal && (
          <p className={styles.hint}>
            <strong>{goal.name}</strong> · {t('goals.savedOf', { saved: formatVnd(goal.savedAmount), target: formatVnd(goal.targetAmount) })}
          </p>
        )}

        {!goal && (
          <div className={styles.field}>
            <label className={styles.label} htmlFor="money-goal">
              {t('goals.receivingGoal')}
            </label>
            <Select
              id="money-goal"
              value={goalId}
              options={[
                ...(goalId ? [] : [{ value: '', label: t('goals.chooseGoalOption') }]),
                ...goals.map((g) => ({ value: g._id, label: g.name })),
              ]}
              onChange={setGoalId}
              disabled={saving}
            />
          </div>
        )}

        <div className={styles.field}>
          <label className={styles.label} htmlFor="money-wallet">
            {isWithdraw ? t('goals.backToWallet') : t('goals.fromWallet')}
          </label>
          {choices.length > 0 ? (
            <Select
              id="money-wallet"
              value={walletId}
              options={choices.map((w) => ({ value: w._id, label: walletLabel(w) }))}
              onChange={setChosenWallet}
              disabled={saving}
            />
          ) : (
            renderNoChoice()
          )}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="money-amount">
            {t('common.amount')}
          </label>
          <div className={styles.amountBox}>
            <input
              id="money-amount"
              className={`${styles.amountInput} ${isWithdraw ? styles.income : styles.expense}`}
              inputMode="numeric"
              autoComplete="off"
              placeholder="0"
              data-autofocus
              value={amount ? formatNumber(Number(amount)) : ''}
              onChange={changeAmount}
            />
            <span>{vndSymbol()}</span>
          </div>
          {wallet && <p className={styles.hint}>{t(isWithdraw ? 'goals.withdrawUpTo' : 'goals.depositUpTo', { amount: formatVnd(Math.max(limit, 0)) })}</p>}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="money-date">
            {t('common.date')}
          </label>
          <DatePicker
            id="money-date"
            max={todayInput()}
            value={date}
            onChange={setDate}
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="money-note">
            {t('common.note')}
          </label>
          <input
            id="money-note"
            className={styles.input}
            autoComplete="off"
            placeholder={t('common.optional')}
            maxLength={200}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>

        {!isWithdraw && <p className={styles.hint}>{t('goals.depositHint')}</p>}

        {error && <Alert>{error}</Alert>}

        <div className={styles.actions}>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button needsNetwork type="submit" disabled={saving || choices.length === 0}>
            {saving ? t('common.saving') : isWithdraw ? t('goals.withdrawFrom') : t('goals.addTo')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
