import { useTranslation } from 'react-i18next';
import OpenDialogs from '../../components/Dialog/OpenDialogs.jsx';
import DeleteGoalDialog from './DeleteGoalDialog.jsx';
import GoalFormDialog from './GoalFormDialog.jsx';
import HistoryDialog from './HistoryDialog.jsx';
import MoneyDialog from './MoneyDialog.jsx';

// The dialogs of the Savings page: form { goal } (null for a new one), money { goal, mode: 'add' | 'withdraw' } (goal = null
// asks which goal receives it), history { goal } and delete { goal }. savings: what useGoals gives.
export default function GoalDialogs({ dialogs, savings }) {
  const { t } = useTranslation();
  const { choices, wallets } = savings;

  return (
    <OpenDialogs
      dialogs={dialogs}
      form={({ goal }, close, done) => (
        <GoalFormDialog goal={goal} onSaved={() => done(t(goal ? 'goals.updated' : 'goals.added'))} onClose={close} />
      )}
      money={({ goal, mode }, close, done) => (
        <MoneyDialog
          goal={goal}
          goals={choices.data}
          wallets={wallets.data}
          walletsFailed={Boolean(wallets.error)}
          onReloadWallets={wallets.reload}
          mode={mode}
          onSaved={() => done(t(mode === 'withdraw' ? 'goals.withdrawn' : 'goals.moneyAdded'))}
          onClose={close}
        />
      )}
      history={({ goal }, close) => <HistoryDialog goal={goal} onClose={close} />}
      delete={({ goal }, close, done) => <DeleteGoalDialog goal={goal} onDeleted={() => done(t('goals.deleted'))} onClose={close} />}
    />
  );
}
