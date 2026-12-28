import { useTranslation } from 'react-i18next';
import type { Debt } from '../../api/types.ts';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import OpenDialogs from '../../components/Dialog/OpenDialogs.tsx';
import DebtFormDialog from './DebtFormDialog.tsx';
import DebtHistoryDialog from './DebtHistoryDialog.tsx';
import DeleteDebtDialog from './DeleteDebtDialog.tsx';

// The dialogs of the Debts page: history { debt }, which leads to form { debt } and delete { debt }
export default function DebtDialogs({ dialogs }: { dialogs: Dialogs }) {
  const { t } = useTranslation();

  return (
    <OpenDialogs
      dialogs={dialogs}
      form={({ debt }: { debt: Debt }, close, done) => (
        <DebtFormDialog debt={debt} onSaved={() => done(t('debts.updated'))} onClose={close} />
      )}
      history={({ debt }: { debt: Debt }, close) => {
        const goTo = (name: 'form' | 'delete') => {
          close();
          dialogs.open(name, { debt });
        };
        return <DebtHistoryDialog debt={debt} onEdit={() => goTo('form')} onDelete={() => goTo('delete')} onClose={close} />;
      }}
      delete={({ debt }: { debt: Debt }, close, done) => (
        <DeleteDebtDialog debt={debt} onDeleted={() => done(t('debts.deleted'))} onClose={close} />
      )}
    />
  );
}
