import { useMemo } from 'react';
import { getCategories } from '../../api/categories.js';
import { getTags } from '../../api/tags.js';
import { getTemplates } from '../../api/templates.js';
import { getWallets } from '../../api/wallets.js';
import { useLoad } from '../../hooks/useLoad.js';
import { activeWallets } from '../../utils/wallets.js';

// What the Quick add dialog offers. Only the categories are needed to add a transaction: a list of templates, tags or
// wallets that fails is simply empty.
export function useQuickAddData() {
  const { data, loading, error, reload, change } = useLoad(
    () => Promise.all([getCategories(), getTemplates().catch(() => [])]),
    []
  );
  // Tags used before, for the suggestions
  const { data: knownTags } = useLoad(() => getTags().catch(() => []), []);
  // Without wallets the picker is left out, and the server uses the default wallet
  const { data: wallets } = useLoad(() => getWallets().catch(() => []), []);

  // Without the debt categories: a debt starts on the Debts page and is paid in the transaction form, which ask for more
  // than this short form does.
  const categories = useMemo(() => (data?.[0] ?? []).filter((category) => category.type !== 'debt'), [data]);

  // Takes the chip of a deleted template away, without loading everything again
  function dropTemplate(id) {
    change(([all, templates]) => [all, templates.filter((template) => template._id !== id)]);
  }

  return {
    categories,
    templates: data?.[1] ?? [],
    knownTags: knownTags ?? [],
    wallets: activeWallets(wallets ?? []),
    loading,
    error,
    reload,
    dropTemplate,
  };
}
