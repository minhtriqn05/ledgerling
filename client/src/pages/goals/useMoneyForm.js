import { useTranslation } from 'react-i18next';
import { addContribution } from '../../api/goals.js';
import { useFields } from '../../hooks/useFields.js';
import { useSave } from '../../hooks/useSave.js';
import { formatVnd } from '../../utils/format.js';
import { todayInput } from '../../utils/vnDate.js';
import { activeWallets, availableIn, defaultWalletId } from '../../utils/wallets.js';

const startFields = (goal) => ({
  goalId: goal?._id ?? '',
  amount: '', // digits only
  date: todayInput(),
  note: '',
});

// The wallets to choose from, each with the most that can move (limit). Money is set aside in a wallet that takes new
// money, up to what is available there; it goes back to a wallet that holds money of the goal, up to what it holds.
function walletChoices({ isWithdraw, goal, wallets }) {
  if (isWithdraw) return (goal?.wallets ?? []).map(({ wallet, saved }) => ({ ...wallet, limit: saved }));
  return activeWallets(wallets ?? []).map((wallet) => ({ ...wallet, limit: availableIn(wallet) }));
}

// The state of MoneyDialog: the fields, their checks and the request.
// - change({ note: 'Bonus' }) changes one or more fields.
// - current: the chosen goal as it is now. choices: the wallets to choose from (see walletChoices). limit: the most that
//   can move with the chosen one.
export function useMoneyForm({ goal, goals, wallets, isWithdraw, onSaved }) {
  const { t } = useTranslation();
  const [chosen, change] = useFields(() => startFields(goal));
  const { saving, error, setError, save } = useSave(onSaved);

  // The goal in the list follows a change on another device; the one the dialog was opened with does not
  const current = goals.find((one) => one._id === chosen.goalId) ?? goal;
  const choices = walletChoices({ isWithdraw, goal: current, wallets });
  const startId = isWithdraw ? choices[0]?._id : defaultWalletId(choices);
  const wallet = choices.find((choice) => choice._id === chosen.walletId) ?? choices.find((choice) => choice._id === startId);
  const fields = { ...chosen, walletId: wallet?._id };
  // A wallet below zero has nothing to give
  const limit = Math.max(wallet?.limit ?? 0, 0);

  function submit() {
    const { walletId, date, note } = fields;
    const amount = Number(fields.amount);
    // Basic checks first; the server validates again. There is always a wallet: without one the button is locked.
    if (!current) return setError(t('goals.chooseGoal'));
    if (!amount) return setError(t('form.enterAmount'));
    if (amount > limit) return setError(t(isWithdraw ? 'goals.withdrawMax' : 'goals.depositMax', { amount: formatVnd(limit) }));

    // The server gets a positive amount for money that is set aside and a negative one for money that goes back
    const data = { amount: isWithdraw ? -amount : amount, walletId, note: note.trim(), date };
    save(() => addContribution(current._id, data));
  }

  return { fields, change, current, choices, limit, submit, saving, error };
}
