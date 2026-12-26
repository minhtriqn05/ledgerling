import { useId } from 'react';
import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import type { Goal, Wallet } from '../../api/types.ts';
import { formatVnd } from '../../utils/format.ts';
import { todayInput } from '../../utils/vnDate.ts';
import AmountField from '../../components/Form/AmountField.tsx';
import DateField from '../../components/Form/DateField.tsx';
import Field from '../../components/Form/Field.tsx';
import FieldRow from '../../components/Form/FieldRow.tsx';
import FormDialog from '../../components/Form/FormDialog.tsx';
import Hint from '../../components/Form/Hint.tsx';
import NoteField from '../../components/Form/NoteField.tsx';
import RetryHint from '../../components/Form/RetryHint.tsx';
import SelectField from '../../components/Form/SelectField.tsx';
import Select from '../../components/Select/Select.tsx';
import { useMoneyForm } from './useMoneyForm.ts';

interface GoalFieldProps {
  goals: Goal[];
  value: string;
  onChange: (goalId: string) => void;
  disabled: boolean;
}

// Which savings goal gets the money, when the dialog was opened without one
function GoalField({ goals, value, ...select }: GoalFieldProps) {
  const { t } = useTranslation();
  const options = goals.map((goal) => ({ value: goal._id, label: goal.name }));
  if (!value) options.unshift({ value: '', label: t('goals.chooseGoalOption') });
  return <SelectField name="goalId" label={t('goals.receivingGoal')} value={value} options={options} {...select} />;
}

interface NoWalletProps {
  isWithdraw: boolean;
  wallets: Wallet[] | null;
  walletsFailed: boolean;
  onReloadWallets: () => unknown;
}

// In the place of the list of wallets, when there is none to choose from
function NoWallet({ isWithdraw, wallets, walletsFailed, onReloadWallets }: NoWalletProps) {
  const { t } = useTranslation();
  if (isWithdraw) return <Hint>{t('goals.nothingToWithdraw')}</Hint>;
  if (wallets) return <Hint>{t('goals.noWallet')}</Hint>;
  if (walletsFailed) return <RetryHint onRetry={onReloadWallets}>{t('wallets.loadFailed')}</RetryHint>;
  return <Hint>{t('wallets.loading')}</Hint>;
}

// How much can move. A new account has nothing in its wallets yet: then where to say what there is.
function Limit({ isWithdraw, limit, onClose }: { isWithdraw: boolean; limit: number; onClose: () => void }) {
  const { t } = useTranslation();
  if (isWithdraw || limit > 0) return <Hint>{t(isWithdraw ? 'goals.withdrawUpTo' : 'goals.depositUpTo', { amount: formatVnd(limit) })}</Hint>;
  return (
    <Hint>
      <Trans i18nKey="goals.depositNothing" components={{ a: <Link to="/wallets" onClick={onClose} /> }} />
    </Hint>
  );
}

interface MoneyDialogProps {
  goal: Goal | null | undefined;
  goals?: Goal[];
  wallets: Wallet[] | null;
  walletsFailed?: boolean;
  onReloadWallets: () => unknown;
  mode: 'add' | 'withdraw';
  onSaved: (goal: Goal) => void;
  onClose: () => void;
}

// The goal the dialog was opened for, and how far it is
function CurrentGoal({ goal }: { goal: Goal }) {
  const { t } = useTranslation();
  return (
    <Hint>
      <strong>{goal.name}</strong> · {t('goals.savedOf', { saved: formatVnd(goal.savedAmount), target: formatVnd(goal.targetAmount) })}
    </Hint>
  );
}

// "Add money" (mode 'add') or "Withdraw money" (mode 'withdraw') for a savings goal.
// - Adding sets the money aside: it stays in its wallet but is no longer available there, and it shows in the expenses as
//   a savings line. The amount cannot be more than what the wallet has available.
// - Withdrawing asks for a wallet that holds money of this goal; the amount cannot be more than that.
// goal: the goal it opens with (null: the user chooses, from `goals`). wallets: from GET /wallets, with `available`; null
// while they load, or when that failed (walletsFailed, and onReloadWallets asks again).
// onSaved(goal) receives the goal returned by the API, with its new saved amount.
export default function MoneyDialog(props: MoneyDialogProps) {
  const { goal, goals = [], wallets, walletsFailed = false, onReloadWallets, mode, onSaved, onClose } = props;
  const { t } = useTranslation();
  const walletFieldId = useId();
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
      problems={form.problems}
      submitLabel={isWithdraw ? t('goals.withdrawFrom') : t('goals.addTo')}
      canSubmit={hasWallet}
      onSubmit={form.submit}
      onClose={onClose}
    >
      {goal ? (
        <CurrentGoal goal={current!} /> // with a goal to start from there is always a current one
      ) : (
        <GoalField goals={goals} value={fields.goalId} onChange={(goalId) => change({ goalId })} disabled={saving} />
      )}

      <Field id={walletFieldId} label={isWithdraw ? t('goals.backToWallet') : t('goals.fromWallet')}>
        {hasWallet ? (
          <Select
            id={walletFieldId}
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
        name="amount"
        label={t('common.amount')}
        tone={isWithdraw ? 'income' : 'expense'}
        data-autofocus
        value={fields.amount}
        onChange={(amount) => change({ amount })}
      >
        {hasWallet && <Limit isWithdraw={isWithdraw} limit={form.limit} onClose={onClose} />}
      </AmountField>

      <FieldRow>
        <DateField label={t('common.date')} max={todayInput()} value={fields.date} onChange={(date) => change({ date })} />
        <NoteField value={fields.note} onChange={(note) => change({ note })} />
      </FieldRow>
      {!isWithdraw && <Hint>{t('goals.depositHint')}</Hint>}
    </FormDialog>
  );
}
