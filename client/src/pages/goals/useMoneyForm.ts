import { useTranslation } from 'react-i18next';
import { addContribution } from '../../api/goals.ts';
import type { Goal, Wallet } from '../../api/types.ts';
import { goalsInOrder } from '../../data/order.ts';
import { savedIn } from '../../data/patch.ts';
import { allGoals } from '../../data/queries.ts';
import { useDraftFields } from '../../hooks/useDraft.ts';
import { useSave } from '../../hooks/useSave.ts';
import { formatVnd } from '../../utils/format.ts';
import { todayInput } from '../../utils/vnDate.ts';
import { activeWallets, availableIn, defaultWalletId } from '../../utils/wallets.ts';

// The wallet is only here once the user chose another one
interface MoneyFields {
  goalId: string;
  amount: string;
  date: string;
  note: string;
  walletId?: string;
}

interface MoneyFormOptions {
  goal: Goal | null | undefined;
  goals: Goal[];
  wallets: Wallet[] | null;
  isWithdraw: boolean;
  onSaved: (goal: Goal) => void;
}

const startFields = (goal: Goal | null | undefined): MoneyFields => ({
  goalId: goal?._id ?? '',
  amount: '', // digits only
  date: todayInput(),
  note: '',
});

// The wallets to choose from, each with the most that can move (limit). Money is set aside in a wallet that takes new
// money, up to what is available there; it goes back to a wallet that holds money of the goal, up to what it holds.
function walletChoices({ isWithdraw, goal, wallets }: Pick<MoneyFormOptions, 'isWithdraw' | 'goal' | 'wallets'>) {
  if (isWithdraw) return (goal?.wallets ?? []).map(({ wallet, saved }) => ({ ...wallet, limit: saved }));
  return activeWallets(wallets ?? []).map((wallet) => ({ ...wallet, limit: availableIn(wallet) }));
}

// The state of MoneyDialog: the fields, their checks and the request.
// - change({ note: 'Bonus' }) changes one or more fields.
// - current: the chosen goal as it is now. choices: the wallets to choose from (see walletChoices). limit: the most that
//   can move with the chosen one.
export function useMoneyForm({ goal, goals, wallets, isWithdraw, onSaved }: MoneyFormOptions) {
  const { t } = useTranslation();
  const { saving, save } = useSave(onSaved);
  const [chosen, change] = useDraftFields(`money.${isWithdraw ? 'out' : 'in'}.${goal?._id ?? 'any'}`, () => startFields(goal), saving);

  // The goal in the list follows a change on another device; the one the dialog was opened with does not
  const current = goals.find((one) => one._id === chosen.goalId) ?? goal;
  const choices = walletChoices({ isWithdraw, goal: current, wallets });
  const startId = isWithdraw ? choices[0]?._id : defaultWalletId(choices);
  const wallet = choices.find((choice) => choice._id === chosen.walletId) ?? choices.find((choice) => choice._id === startId);
  const fields = { ...chosen, walletId: wallet?._id };
  // A wallet below zero has nothing to give
  const limit = Math.max(wallet?.limit ?? 0, 0);

  // There is always a wallet: without one the button is locked
  const amount = Number(fields.amount);
  const most = isWithdraw ? 'goals.withdrawMax' : limit > 0 ? 'goals.depositMax' : 'goals.depositNothingShort';
  const tooMuch = amount > limit ? t(most, { amount: formatVnd(limit) }) : '';
  const problems = {
    goalId: current ? '' : t('goals.chooseGoal'),
    amount: amount ? tooMuch : t('form.enterAmount'),
  };

  function submit() {
    const { walletId, date, note } = fields;
    // The server gets a positive amount for money that is set aside and a negative one for money that goes back
    const data = { amount: isWithdraw ? -amount : amount, walletId, note: note.trim(), date };
    // Without a goal that is a problem of the form, and it is not submitted
    save(savedIn(allGoals.key, current!, () => addContribution(current!._id, data), goalsInOrder).send);
  }

  return { fields, change, current, choices, limit, problems, submit, saving };
}
