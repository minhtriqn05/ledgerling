import { useTranslation } from 'react-i18next';
import type { Goal } from '../../api/types.ts';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import OpenDialogs from '../../components/Dialog/OpenDialogs.tsx';
import DeleteGoalDialog from './DeleteGoalDialog.tsx';
import GoalFormDialog from './GoalFormDialog.tsx';
import HistoryDialog from './HistoryDialog.tsx';
import MoneyDialog from './MoneyDialog.tsx';
import type { useGoals } from './useGoals.ts';

// The dialogs of the Savings page: form { goal } (null for a new one), money { goal, mode: 'add' | 'withdraw' } (goal = null
// asks which goal receives it), history { goal } and delete { goal }. savings: what useGoals gives.
export default function GoalDialogs({ dialogs, savings }: { dialogs: Dialogs; savings: ReturnType<typeof useGoals> }) {
  const { t } = useTranslation();
  const { choices, wallets } = savings;

  return (
    <OpenDialogs
      dialogs={dialogs}
      form={({ goal }: { goal: Goal | null }, close, done) => (
        <GoalFormDialog goal={goal} onSaved={() => done(t(goal ? 'goals.updated' : 'goals.added'))} onClose={close} />
      )}
      money={({ goal, mode }: { goal: Goal | null; mode: 'add' | 'withdraw' }, close, done) => (
        <MoneyDialog
          goal={goal}
          // The buttons that open it wait for the goals
          goals={choices.data!}
          wallets={wallets.data}
          walletsFailed={Boolean(wallets.error)}
          onReloadWallets={wallets.reload}
          mode={mode}
          onSaved={() => done(t(mode === 'withdraw' ? 'goals.withdrawn' : 'goals.moneyAdded'))}
          onClose={close}
        />
      )}
      history={({ goal }: { goal: Goal }, close) => <HistoryDialog goal={goal} onClose={close} />}
      delete={({ goal }: { goal: Goal }, close, done) => (
        <DeleteGoalDialog goal={goal} onDeleted={() => done(t('goals.deleted'))} onClose={close} />
      )}
    />
  );
}
