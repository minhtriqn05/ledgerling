import { useDialogs } from '../hooks/useDialogs.js';
import { lazyDialogs } from '../components/Dialog/lazyDialogs.jsx';
import Page from '../components/Page/Page.jsx';
import GoalList from './goals/GoalList.jsx';
import GoalsHeader from './goals/GoalsHeader.jsx';
import { useGoals } from './goals/useGoals.js';

const GoalDialogs = lazyDialogs(() => import('./goals/GoalDialogs.jsx'));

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
