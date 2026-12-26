import { allCategories, allDebts, allWallets } from '../../data/queries.js';
import { useAnswer, useChoices } from '../../data/useAnswer.js';

// The debts, open ones first, with the wallets and the categories that their dialogs offer
export function useDebts() {
  return { debts: useAnswer(allDebts), wallets: useChoices(allWallets), categories: useChoices(allCategories) };
}
