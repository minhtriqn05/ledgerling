import { useTranslation } from 'react-i18next';
import type { Budget } from '../../api/types.ts';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import OpenDialogs from '../../components/Dialog/OpenDialogs.tsx';
import BudgetFormDialog from './BudgetFormDialog.tsx';
import DeleteBudgetDialog from './DeleteBudgetDialog.tsx';

// The dialogs of the Budgets page: form { budget, month } (budget = null for a new one) and delete { budget }
export default function BudgetDialogs({ dialogs }: { dialogs: Dialogs }) {
  const { t } = useTranslation();

  return (
    <OpenDialogs
      dialogs={dialogs}
      form={({ budget, month }: { budget: Budget | null; month: string }, close, done) => (
        <BudgetFormDialog
          budget={budget}
          month={month}
          onSaved={() => done(t(budget ? 'budgets.updated' : 'budgets.added'))}
          onClose={close}
        />
      )}
      delete={({ budget }: { budget: Budget }, close, done) => (
        <DeleteBudgetDialog budget={budget} onDeleted={() => done(t('budgets.deleted'))} onClose={close} />
      )}
    />
  );
}
