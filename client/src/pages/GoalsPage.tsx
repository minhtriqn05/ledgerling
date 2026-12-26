import { useDialogs } from '../hooks/useDialogs.ts';
import { lazyDialogs } from '../components/Dialog/lazyDialogs.tsx';
import Page from '../components/Page/Page.tsx';
import GoalList from './goals/GoalList.tsx';
import GoalsHeader from './goals/GoalsHeader.tsx';
import { useGoals } from './goals/useGoals.ts';

const GoalDialogs = lazyDialogs(() => import('./goals/GoalDialogs.tsx'));

// Savings ("Tiết kiệm"): a grid of savings goal cards. Money is set aside from a wallet (it stays there but is no longer
// available) and can be taken back to it.
export default function GoalsPage() {
  const savings = useGoals();
  const dialogs = useDialogs();

  return (
    <Page>
      <GoalsHeader goals={savings.goals} onOpen={dialogs.open} />
      <GoalList goals={savings.goals} onOpen={dialogs.open} />
      <GoalDialogs dialogs={dialogs} savings={savings} />
    </Page>
  );
}
