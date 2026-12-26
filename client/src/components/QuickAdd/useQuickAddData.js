import { useMemo } from 'react';
import { allCategories, allTags, allTemplates, allWallets } from '../../data/queries.js';
import { useAnswer, useChoices } from '../../data/useAnswer.js';
import { activeWallets } from '../../utils/wallets.js';

// What the Quick add dialog offers. Only the categories are needed to add a transaction: a list of templates, tags (used
// before, for the suggestions) or wallets that fails is simply empty.
export function useQuickAddData() {
  const { data, loading, error, reload } = useChoices(allCategories);
  const templates = useAnswer(allTemplates).data ?? [];
  const knownTags = useAnswer(allTags).data ?? [];
  // Without wallets the picker is left out, and the server uses the default wallet
  const wallets = activeWallets(useChoices(allWallets).data ?? []);

  // Without the debt categories: a debt starts on the Debts page and is paid in the transaction form, which ask for more
  // than this short form does.
  const categories = useMemo(() => (data ?? []).filter((category) => category.type !== 'debt'), [data]);

  return { categories, templates, knownTags, wallets, loading, error, reload };
}
