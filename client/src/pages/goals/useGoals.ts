import { allGoals, allWallets } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';

// The savings goals, and the wallets their money is in.
// The API sorts the goals: goals still to reach first (nearest deadline first), completed last.
export const useGoals = () => ({ goals: useAnswer(allGoals), wallets: useAnswer(allWallets) });
