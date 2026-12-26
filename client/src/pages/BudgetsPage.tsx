import type { Budget } from '../api/types.ts';
import { useDialogs } from '../hooks/useDialogs.ts';
import { lazyDialogs } from '../components/Dialog/lazyDialogs.tsx';
import Page from '../components/Page/Page.tsx';
import BudgetList from './budgets/BudgetList.tsx';
import BudgetsHeader from './budgets/BudgetsHeader.tsx';
import { useBudgets } from './budgets/useBudgets.ts';

const BudgetDialogs = lazyDialogs(() => import('./budgets/BudgetDialogs.tsx'));

// Header with the month picker, then a grid of budget cards.
export default function BudgetsPage() {
  const budgets = useBudgets();
  const dialogs = useDialogs();
  const { month } = budgets;
  const { open } = dialogs;
  // budget = null for a new one. The cards can still be those of the month before.
  const openForm = (budget: Budget | null) => open('form', { budget, month: budget?.month ?? month });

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
