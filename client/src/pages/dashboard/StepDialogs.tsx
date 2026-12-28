import { useTranslation } from 'react-i18next';
import type { Category, Wallet } from '../../api/types.ts';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import OpenDialogs from '../../components/Dialog/OpenDialogs.tsx';
import BudgetFormDialog from '../budgets/BudgetFormDialog.tsx';
import WalletFormDialog from '../wallets/WalletFormDialog.tsx';

// The forms that the first steps open: wallet { wallet } and budget { month, category }
export default function StepDialogs({ dialogs }: { dialogs: Dialogs }) {
  const { t } = useTranslation();
  return (
    <OpenDialogs
      dialogs={dialogs}
      wallet={({ wallet }: { wallet: Wallet }, close, done) => (
        <WalletFormDialog wallet={wallet} onSaved={() => done(t('wallets.updated'))} onClose={close} />
      )}
      budget={({ month, category }: { month: string; category: Category }, close, done) => (
        <BudgetFormDialog month={month} category={category} onSaved={() => done(t('budgets.added'))} onClose={close} />
      )}
    />
  );
}
