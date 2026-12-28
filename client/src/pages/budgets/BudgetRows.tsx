import type { Budget } from '../../api/types.ts';
import { stableKey, type Shown } from '../../data/patch.ts';
import BudgetRow from './BudgetRow.tsx';
import styles from './BudgetRow.module.css';

interface BudgetRowsProps {
  budgets: Shown<Budget>[];
  onEdit?: (budget: Budget) => void;
}

// The fullest one first. One that is being saved has no share yet and waits at the end.
const byFullness = (a: Shown<Budget>, b: Shown<Budget>) =>
  (b.percent ?? -1) - (a.percent ?? -1) || a.category.name.localeCompare(b.category.name);

export default function BudgetRows({ budgets, onEdit }: BudgetRowsProps) {
  return (
    <ul className={styles.list}>
      {[...budgets].sort(byFullness).map((budget) => (
        <BudgetRow key={stableKey(budget)} budget={budget} onEdit={onEdit} />
      ))}
    </ul>
  );
}
