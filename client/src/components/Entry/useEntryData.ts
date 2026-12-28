import { allCategories, allDebts, allGoals, allTags, allTemplates, allWallets } from '../../data/queries.ts';
import { useAnswer, useChoices } from '../../data/useAnswer.ts';

// What the entry sheet offers. Only the categories are needed to write an expense down: any other list that fails is empty, and the
// part of the sheet that needs it says so.
export function useEntryData() {
  const categories = useChoices(allCategories);
  const wallets = useChoices(allWallets);
  const goals = useChoices(allGoals);
  const debts = useChoices(allDebts);
  return {
    categories,
    wallets: wallets.data ?? [],
    goals,
    debts,
    knownTags: useAnswer(allTags).data ?? [],
    templates: useAnswer(allTemplates).data ?? [],
  };
}
export type EntryData = ReturnType<typeof useEntryData>;
