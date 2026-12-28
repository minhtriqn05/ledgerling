import type { Goal } from '../../api/types.ts';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import { useAppOutlet } from '../../components/AppLayout/appOutlet.ts';
import CardGrid from '../../components/CardGrid/CardGrid.tsx';
import GoalCard from './GoalCard.tsx';

interface GoalCardsProps {
  goals: Goal[];
  onOpen: Dialogs['open']; // one of the dialogs of GoalDialogs.tsx
  slides?: boolean;
}

// The cards of some savings goals. Money goes in and comes out through the sheet where all money is written down.
export default function GoalCards({ goals, onOpen, slides }: GoalCardsProps) {
  const { openEntry } = useAppOutlet();
  return (
    <CardGrid items={goals} minWidth="330px" slides={slides}>
      {(goal) => (
        <GoalCard
          goal={goal}
          onAddMoney={() => openEntry({ kind: 'deposit', goal })}
          onWithdraw={() => openEntry({ kind: 'withdraw', goal })}
          onHistory={() => onOpen('history', { goal })}
          onEdit={() => onOpen('form', { goal })}
          onDelete={() => onOpen('delete', { goal })}
        />
      )}
    </CardGrid>
  );
}
