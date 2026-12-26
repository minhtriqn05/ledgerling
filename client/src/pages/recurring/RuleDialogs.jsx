import { AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../context/ToastContext.jsx';
import DeleteRuleDialog from './DeleteRuleDialog.jsx';
import RuleFormDialog from './RuleFormDialog.jsx';

// The dialogs of the Recurring page. dialog says which one is open: null, { type: 'form', rule } (rule = null for a new one)
// or { type: 'delete', rule }. recurring: what useRules gives.
export default function RuleDialogs({ dialog, recurring, onClose }) {
  const { t } = useTranslation();
  const toast = useToast();

  // Loads the list again: a rule that starts in the past has already created transactions, so its next run changed.
  function handleSaved() {
    toast.success(dialog.rule ? t('recurring.updated') : t('recurring.added'));
    onClose();
    recurring.reload();
  }

  function handleDeleted(rule) {
    toast.success(t('recurring.deleted'));
    onClose();
    recurring.showDeleted(rule);
  }

  return (
    <AnimatePresence>
      {dialog?.type === 'form' && (
        <RuleFormDialog key="form" rule={dialog.rule} categories={recurring.categories} onSaved={handleSaved} onClose={onClose} />
      )}
      {dialog?.type === 'delete' && <DeleteRuleDialog key="delete" rule={dialog.rule} onDeleted={handleDeleted} onClose={onClose} />}
    </AnimatePresence>
  );
}
