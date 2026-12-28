import type { Budget, Category } from '../api/types.ts';
import { useDialogs } from '../hooks/useDialogs.ts';
import { lazyDialogs } from '../components/Dialog/lazyDialogs.tsx';
import Page from '../components/Page/Page.tsx';
import BudgetList from './budgets/BudgetList.tsx';
import BudgetsHeader from './budgets/BudgetsHeader.tsx';
import { useBudgets } from './budgets/useBudgets.ts';

const BudgetDialogs = lazyDialogs(() => import('./budgets/BudgetDialogs.tsx'));

// How much is left within the limits of a month, then the limits, then the categories without one
export default function BudgetsPage() {
  const budgets = useBudgets();
  const dialogs = useDialogs();
  // A budget on screen can still be one of the month before
  const edit = (budget: Budget) => dialogs.open('form', { budget, month: budget.month });
  const add = (category?: Category) => dialogs.open('form', { budget: null, category, month: budgets.month });

  return (
    <Page head={<BudgetsHeader budgets={budgets} />}>
      <BudgetList budgets={budgets} onAdd={add} onEdit={edit} />
      <BudgetDialogs dialogs={dialogs} />
    </Page>
  );
}
