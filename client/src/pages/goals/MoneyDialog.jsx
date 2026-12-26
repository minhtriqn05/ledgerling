import { useTranslation } from 'react-i18next';
import { formatVnd } from '../../utils/format.js';
import { todayInput } from '../../utils/vnDate.js';
import AmountField from '../../components/Form/AmountField.jsx';
import DateField from '../../components/Form/DateField.jsx';
import Field from '../../components/Form/Field.jsx';
import FormDialog from '../../components/Form/FormDialog.jsx';
import Hint from '../../components/Form/Hint.jsx';
import NoteField from '../../components/Form/NoteField.jsx';
import RetryHint from '../../components/Form/RetryHint.jsx';
import SelectField from '../../components/Form/SelectField.jsx';
import Select from '../../components/Select/Select.jsx';
import { useMoneyForm } from './useMoneyForm.js';

// Which savings goal gets the money, when the dialog was opened without one
function GoalField({ goals, value, ...select }) {
  const { t } = useTranslation();
  const options = goals.map((goal) => ({ value: goal._id, label: goal.name }));
  if (!value) options.unshift({ value: '', label: t('goals.chooseGoalOption') });
  return <SelectField id="money-goal" label={t('goals.receivingGoal')} value={value} options={options} {...select} />;
}

// In the place of the list of wallets, when there is none to choose from
function NoWallet({ isWithdraw, wallets, walletsFailed, onReloadWallets }) {
  const { t } = useTranslation();
  if (isWithdraw) return <Hint>{t('goals.nothingToWithdraw')}</Hint>;
  if (wallets) return <Hint>{t('goals.noWallet')}</Hint>;
  if (walletsFailed) return <RetryHint onRetry={onReloadWallets}>{t('wallets.loadFailed')}</RetryHint>;
  return <Hint>{t('wallets.loading')}</Hint>;
}

// "Add money" (mode 'add') or "Withdraw money" (mode 'withdraw') for a savings goal.
// - Adding sets the money aside: it stays in its wallet but is no longer available there, and it shows in the expenses as
//   a savings line. The amount cannot be more than what the wallet has available.
// - Withdrawing asks for a wallet that holds money of this goal; the amount cannot be more than that.
// goal: the goal it opens with (null: the user chooses, from `goals`). wallets: from GET /wallets, with `available`; null
// while they load, or when that failed (walletsFailed, and onReloadWallets asks again).
// onSaved(goal) receives the goal returned by the API, with its new saved amount.
export default function MoneyDialog({ goal, goals = [], wallets, walletsFailed = false, onReloadWallets, mode, onSaved, onClose }) {
  const { t } = useTranslation();
  const isWithdraw = mode === 'withdraw';
  const form = useMoneyForm({ goal, goals, wallets, isWithdraw, onSaved });
  const { fields, change, current, choices, saving } = form;
  const hasWallet = choices.length > 0;
  // Each wallet says how much of its money can move
  const walletOptions = choices.map(({ _id, name, limit }) => ({
    value: _id,
    label: t(isWithdraw ? 'goals.walletHeld' : 'goals.walletAvailable', { name, amount: formatVnd(limit) }),
  }));

  return (
    <FormDialog
      title={isWithdraw ? t('goals.withdrawMoney') : t('goals.addMoney')}
      saving={saving}
      error={form.error}
      submitLabel={isWithdraw ? t('goals.withdrawFrom') : t('goals.addTo')}
      canSubmit={hasWallet}
      onSubmit={form.submit}
      onClose={onClose}
    >
      {goal ? (
        <Hint>
          <strong>{current.name}</strong> ·{' '}
          {t('goals.savedOf', { saved: formatVnd(current.savedAmount), target: formatVnd(current.targetAmount) })}
        </Hint>
      ) : (
        <GoalField goals={goals} value={fields.goalId} onChange={(goalId) => change({ goalId })} disabled={saving} />
      )}

      <Field id="money-wallet" label={isWithdraw ? t('goals.backToWallet') : t('goals.fromWallet')}>
        {hasWallet ? (
          <Select
            id="money-wallet"
            value={fields.walletId}
            options={walletOptions}
            onChange={(walletId) => change({ walletId })}
            disabled={saving}
          />
        ) : (
          <NoWallet isWithdraw={isWithdraw} wallets={wallets} walletsFailed={walletsFailed} onReloadWallets={onReloadWallets} />
        )}
      </Field>

      <AmountField
        id="money-amount"
        label={t('common.amount')}
        tone={isWithdraw ? 'income' : 'expense'}
        data-autofocus
        value={fields.amount}
        onChange={(amount) => change({ amount })}
      >
        {hasWallet && <Hint>{t(isWithdraw ? 'goals.withdrawUpTo' : 'goals.depositUpTo', { amount: formatVnd(form.limit) })}</Hint>}
      </AmountField>

      <DateField id="money-date" label={t('common.date')} max={todayInput()} value={fields.date} onChange={(date) => change({ date })} />
      <NoteField id="money-note" value={fields.note} onChange={(note) => change({ note })} />
      {!isWithdraw && <Hint>{t('goals.depositHint')}</Hint>}
    </FormDialog>
  );
}
