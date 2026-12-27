import { allGoals, allWallets } from '../../data/queries.ts';
import { useAnswer, useChoices } from '../../data/useAnswer.ts';

// The savings goals, those that can get money already (choices), and the wallets it is set aside in with what each has
// available.
// The API sorts the goals: goals still to reach first (nearest deadline first), completed last.
export function useGoals() {
  return { goals: useAnswer(allGoals), choices: useChoices(allGoals), wallets: useChoices(allWallets) };
}
