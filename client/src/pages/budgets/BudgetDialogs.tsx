import { useTranslation } from 'react-i18next';
import type { Budget, Category } from '../../api/types.ts';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import OpenDialogs from '../../components/Dialog/OpenDialogs.tsx';
import BudgetFormDialog from './BudgetFormDialog.tsx';
import DeleteBudgetDialog from './DeleteBudgetDialog.tsx';

// A type and not an interface: what a dialog is opened with has names of its own (OpenDialogs.tsx)
type FormOf = {
  budget: Budget | null;
  category?: Category;
  month: string;
};

// The dialogs of the Budgets page: form { budget, category, month } (budget = null for a new one) and delete { budget }, which the
// form leads to
export default function BudgetDialogs({ dialogs }: { dialogs: Dialogs }) {
  const { t } = useTranslation();

  return (
    <OpenDialogs
      dialogs={dialogs}
      form={({ budget, category, month }: FormOf, close, done) => (
        <BudgetFormDialog
          budget={budget}
          category={category}
          month={month}
          onSaved={() => done(t(budget ? 'budgets.updated' : 'budgets.added'))}
          onDelete={() => {
            close();
            dialogs.open('delete', { budget });
          }}
          onClose={close}
        />
      )}
      delete={({ budget }: { budget: Budget }, close, done) => (
        <DeleteBudgetDialog budget={budget} onDeleted={() => done(t('budgets.deleted'))} onClose={close} />
      )}
    />
  );
}
