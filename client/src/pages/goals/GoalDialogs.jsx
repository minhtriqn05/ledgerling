import { AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../context/ToastContext.jsx';
import DeleteGoalDialog from './DeleteGoalDialog.jsx';
import GoalFormDialog from './GoalFormDialog.jsx';
import HistoryDialog from './HistoryDialog.jsx';
import MoneyDialog from './MoneyDialog.jsx';

// The dialogs of the Savings page. dialog says which one is open: null, { type: 'form', goal } (goal = null for a new one),
// { type: 'money', goal, mode: 'add' | 'withdraw' } (goal = null asks which goal receives it), { type: 'history', goal }
// or { type: 'delete', goal }. savings: what useGoals gives.
export default function GoalDialogs({ dialog, savings, onClose }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { goals, wallets } = savings;

  function handleFormSaved(saved) {
    toast.success(dialog.goal ? t('goals.updated') : t('goals.added'));
    onClose();
    savings.showSaved(saved);
  }

  function handleMoneySaved(saved) {
    toast.success(dialog.mode === 'withdraw' ? t('goals.withdrawn') : t('goals.moneyAdded'));
    onClose();
    savings.showMoneyMoved(saved);
  }

  function handleDeleted(goal) {
    toast.success(t('goals.deleted'));
    onClose();
    savings.showDeleted(goal);
  }

  return (
    <AnimatePresence>
      {dialog?.type === 'form' && <GoalFormDialog key="form" goal={dialog.goal} onSaved={handleFormSaved} onClose={onClose} />}
      {dialog?.type === 'money' && (
        <MoneyDialog
          key="money"
          goal={dialog.goal}
          goals={goals.data}
          wallets={wallets.data}
          walletsFailed={Boolean(wallets.error)}
          onReloadWallets={wallets.reload}
          mode={dialog.mode}
          onSaved={handleMoneySaved}
          onClose={onClose}
        />
      )}
      {dialog?.type === 'history' && (
        <HistoryDialog key="history" goal={dialog.goal} onChanged={savings.showMoneyMoved} onClose={onClose} />
      )}
      {dialog?.type === 'delete' && <DeleteGoalDialog key="delete" goal={dialog.goal} onDeleted={handleDeleted} onClose={onClose} />}
    </AnimatePresence>
  );
}
