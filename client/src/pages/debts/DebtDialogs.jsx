import { useTranslation } from 'react-i18next';
import OpenDialogs from '../../components/Dialog/OpenDialogs.jsx';
import DebtFormDialog from './DebtFormDialog.jsx';
import DebtHistoryDialog from './DebtHistoryDialog.jsx';
import DeleteDebtDialog from './DeleteDebtDialog.jsx';
import PaymentDialog from './PaymentDialog.jsx';

// The dialogs of the Debts page: form { debt, kind } (debt = null for a new one), pay { debt }, history { debt } and
// delete { debt }. data: what useDebts gives.
export default function DebtDialogs({ dialogs, data }) {
  const { t } = useTranslation();
  const { wallets, categories } = data;

  return (
    <OpenDialogs
      dialogs={dialogs}
      form={({ debt, kind }, close, done) => (
        <DebtFormDialog
          debt={debt}
          kind={kind}
          wallets={wallets.data ?? []}
          categories={categories.data ?? []}
          onSaved={() => done(t(debt ? 'debts.updated' : 'debts.added'))}
          onClose={close}
        />
      )}
      pay={({ debt }, close, done) => (
        <PaymentDialog
          debt={debt}
          wallets={wallets.data ?? []}
          categories={categories.data}
          categoriesFailed={Boolean(categories.error)}
          onReloadCategories={categories.reload}
          onSaved={() => done(t(debt.kind === 'borrow' ? 'debts.repaid' : 'debts.collectedDone'))}
          onClose={close}
        />
      )}
      history={({ debt }, close) => <DebtHistoryDialog debt={debt} onClose={close} />}
      delete={({ debt }, close, done) => <DeleteDebtDialog debt={debt} onDeleted={() => done(t('debts.deleted'))} onClose={close} />}
    />
  );
}
