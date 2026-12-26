import { useTranslation } from 'react-i18next';
import type { Debt } from '../../api/types.ts';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import OpenDialogs from '../../components/Dialog/OpenDialogs.tsx';
import DebtFormDialog from './DebtFormDialog.tsx';
import DebtHistoryDialog from './DebtHistoryDialog.tsx';
import DeleteDebtDialog from './DeleteDebtDialog.tsx';
import PaymentDialog from './PaymentDialog.tsx';
import type { useDebts } from './useDebts.ts';

// The dialogs of the Debts page: form { debt, kind } (debt = null for a new one), pay { debt }, history { debt } and
// delete { debt }. data: what useDebts gives.
export default function DebtDialogs({ dialogs, data }: { dialogs: Dialogs; data: ReturnType<typeof useDebts> }) {
  const { t } = useTranslation();
  const { wallets, categories } = data;

  return (
    <OpenDialogs
      dialogs={dialogs}
      form={({ debt, kind }: { debt: Debt | null; kind: Debt['kind'] }, close, done) => (
        <DebtFormDialog
          debt={debt}
          kind={kind}
          wallets={wallets.data ?? []}
          categories={categories.data ?? []}
          onSaved={() => done(t(debt ? 'debts.updated' : 'debts.added'))}
          onClose={close}
        />
      )}
      pay={({ debt }: { debt: Debt }, close, done) => (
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
      history={({ debt }: { debt: Debt }, close) => <DebtHistoryDialog debt={debt} onClose={close} />}
      delete={({ debt }: { debt: Debt }, close, done) => (
        <DeleteDebtDialog debt={debt} onDeleted={() => done(t('debts.deleted'))} onClose={close} />
      )}
    />
  );
}
