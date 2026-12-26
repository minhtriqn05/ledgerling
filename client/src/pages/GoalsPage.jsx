import { useState } from 'react';
import Page from '../components/Page/Page.jsx';
import GoalDialogs from './goals/GoalDialogs.jsx';
import GoalList from './goals/GoalList.jsx';
import GoalsHeader from './goals/GoalsHeader.jsx';
import { useGoals } from './goals/useGoals.js';

// Savings ("Tiết kiệm"): a grid of savings goal cards. Money is set aside from a wallet (it stays there but is no longer
// available) and can be taken back to it.
export default function GoalsPage() {
  const savings = useGoals();
  const [dialog, setDialog] = useState(null); // the open dialog, see GoalDialogs

  return (
    <Page>
      <GoalsHeader goals={savings.goals} onOpen={setDialog} />
      <GoalList goals={savings.goals} onOpen={setDialog} />
      <GoalDialogs dialog={dialog} savings={savings} onClose={() => setDialog(null)} />
    </Page>
  );
}
