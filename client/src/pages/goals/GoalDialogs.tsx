import { useTranslation } from 'react-i18next';
import type { Goal } from '../../api/types.ts';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import OpenDialogs from '../../components/Dialog/OpenDialogs.tsx';
import DeleteGoalDialog from './DeleteGoalDialog.tsx';
import GoalFormDialog from './GoalFormDialog.tsx';
import HistoryDialog from './HistoryDialog.tsx';

// The dialogs of a savings goal: form { goal } (null for a new one), history { goal } and delete { goal }. Money goes in and out
// through the sheet of the layout (components/Entry).
export default function GoalDialogs({ dialogs }: { dialogs: Dialogs }) {
  const { t } = useTranslation();

  return (
    <OpenDialogs
      dialogs={dialogs}
      form={({ goal }: { goal: Goal | null }, close, done) => (
        <GoalFormDialog
          goal={goal}
          onSaved={() => done(t(goal ? 'goals.updated' : 'goals.added'))}
          onDelete={() => {
            close();
            dialogs.open('delete', { goal });
          }}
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
