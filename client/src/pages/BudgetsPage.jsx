import { useDialogs } from '../hooks/useDialogs.js';
import { lazyDialogs } from '../components/Dialog/lazyDialogs.jsx';
import Page from '../components/Page/Page.jsx';
import BudgetList from './budgets/BudgetList.jsx';
import BudgetsHeader from './budgets/BudgetsHeader.jsx';
import { useBudgets } from './budgets/useBudgets.js';

const BudgetDialogs = lazyDialogs(() => import('./budgets/BudgetDialogs.jsx'));

// Header with the month picker, then a grid of budget cards.
export default function BudgetsPage() {
  const budgets = useBudgets();
  const dialogs = useDialogs();
  const { month } = budgets;
  const { open } = dialogs;
  // budget = null for a new one. The cards can still be those of the month before.
  const openForm = (budget) => open('form', { budget, month: budget?.month ?? month });

  return (
    <Page>
      <BudgetsHeader budgets={budgets} onAdd={() => openForm(null)} />
      <BudgetList
        budgets={budgets}
        onAdd={() => openForm(null)}
        onEdit={openForm}
        onDelete={(budget) => open('delete', { budget })}
      />
      <BudgetDialogs dialogs={dialogs} />
    </Page>
  );
}
