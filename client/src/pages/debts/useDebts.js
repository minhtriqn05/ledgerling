import { getCategories } from '../../api/categories.js';
import { getDebts } from '../../api/debts.js';
import { getWallets } from '../../api/wallets.js';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import { useLoad } from '../../hooks/useLoad.js';

// The debts, open ones first, with the wallets and the categories that their dialogs offer
export function useDebts() {
  const debts = useLoad(getDebts, []);
  const wallets = useLoad(getWallets, []);
  const categories = useLoad(getCategories, []);

  // A payment in Transactions or a change on another device changes the numbers: they change in place
  function refresh() {
    debts.refresh();
    wallets.refresh();
  }
  useLiveRefresh(['debts', 'transactions', 'wallets'], refresh);
  useLiveRefresh('categories', categories.refresh);

  return { debts, wallets, categories, refresh };
}
