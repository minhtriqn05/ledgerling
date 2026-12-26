import { useTranslation } from 'react-i18next';
import OpenDialogs from '../../components/Dialog/OpenDialogs.jsx';
import BudgetFormDialog from './BudgetFormDialog.jsx';
import DeleteBudgetDialog from './DeleteBudgetDialog.jsx';

// The dialogs of the Budgets page: form { budget, month } (budget = null for a new one) and delete { budget }
export default function BudgetDialogs({ dialogs }) {
  const { t } = useTranslation();

  return (
    <OpenDialogs
      dialogs={dialogs}
      form={({ budget, month }, close, done) => (
        <BudgetFormDialog
          budget={budget}
          month={month}
          onSaved={() => done(t(budget ? 'budgets.updated' : 'budgets.added'))}
          onClose={close}
        />
      )}
      delete={({ budget }, close, done) => (
        <DeleteBudgetDialog budget={budget} onDeleted={() => done(t('budgets.deleted'))} onClose={close} />
      )}
    />
  );
}
