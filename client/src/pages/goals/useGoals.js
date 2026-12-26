import { getGoals } from '../../api/goals.js';
import { getWallets } from '../../api/wallets.js';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import { useLoad } from '../../hooks/useLoad.js';

// The savings goals, and the wallets their money is set aside in with what each has available.
// The API sorts the goals: goals still to reach first (nearest deadline first), completed last.
export function useGoals() {
  const wallets = useLoad(getWallets, []);
  const goals = useLoad(getGoals, []);

  // Another device changed something: the cards change in place, an open dialog stays open
  // "transactions" too: deleting a savings line there takes its money back from the goal
  useLiveRefresh(['goals', 'transactions'], goals.refresh);
  useLiveRefresh(['wallets', 'transactions'], wallets.refresh);

  // Shows the goal the API returned right away (a new goal at the top, a known goal in place), then asks for the
  // list again in the background: a new deadline or saving money can complete a goal, which changes its place in the order.
  function showSaved(saved) {
    goals.change((list) =>
      list.some((goal) => goal._id === saved._id) ? list.map((goal) => (goal._id === saved._id ? saved : goal)) : [saved, ...list]
    );
    goals.refresh();
  }

  // Money went into a goal or came back from it, so the money available in the wallet changed too
  function showMoneyMoved(saved) {
    showSaved(saved);
    wallets.refresh();
  }

  // The money set aside for it can be used again
  function showDeleted(goal) {
    goals.change((list) => list.filter((other) => other._id !== goal._id));
    wallets.refresh();
  }

  return { goals, wallets, showSaved, showMoneyMoved, showDeleted };
}
