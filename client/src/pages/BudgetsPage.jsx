import { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../context/ToastContext.jsx';
import Page from '../components/Page/Page.jsx';
import BudgetFormDialog from './budgets/BudgetFormDialog.jsx';
import BudgetList from './budgets/BudgetList.jsx';
import BudgetsHeader from './budgets/BudgetsHeader.jsx';
import { useBudgets } from './budgets/useBudgets.js';

// Header with the month picker, then a grid of budget cards.
export default function BudgetsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const budgets = useBudgets();
  // The open dialog: null or { budget } (budget = null for a new one)
  const [dialog, setDialog] = useState(null);
  const openForm = (budget) => setDialog({ budget });

  // The form calls this with the budget the API returned (new or updated).
  function handleSaved(saved) {
    toast.success(dialog.budget ? t('budgets.updated') : t('budgets.added'));
    setDialog(null);
    budgets.showSaved(saved);
  }

  return (
    <Page>
      <BudgetsHeader budgets={budgets} onAdd={() => openForm(null)} />
      <BudgetList budgets={budgets} onAdd={() => openForm(null)} onEdit={openForm} />

      <AnimatePresence>
        {dialog && (
          <BudgetFormDialog
            key="budget-form"
            budget={dialog.budget}
            month={budgets.month}
            {...budgets.formProps}
            onSaved={handleSaved}
            onClose={() => setDialog(null)}
          />
        )}
      </AnimatePresence>
    </Page>
  );
}
