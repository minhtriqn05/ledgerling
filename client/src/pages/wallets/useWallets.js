import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '../../api/axios.js';
import { getTransfers, getWallets, updateWallet } from '../../api/wallets.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import { useLoad } from '../../hooks/useLoad.js';
import { activeWallets } from '../../utils/wallets.js';

const TRANSFERS_PER_PAGE = 10;

// The wallets, and one page of the transfers between them
export function useWallets() {
  const { t } = useTranslation();
  const toast = useToast();
  const wallets = useLoad(getWallets, []);
  const [transferPage, setTransferPage] = useState(1);
  const transfers = useLoad(() => getTransfers({ page: transferPage, limit: TRANSFERS_PER_PAGE }), [transferPage]);
  const active = activeWallets(wallets.data ?? []);

  // A transaction changes a balance, and another device may change anything: the numbers change in place
  function refresh() {
    wallets.refresh();
    transfers.refresh();
  }
  useLiveRefresh(['wallets', 'transactions'], refresh);

  function showNewTransfer() {
    setTransferPage(1); // the newest transfer is on the first page
    refresh();
  }

  function showTransferDeleted() {
    // The last row of a page: go back one page, which loads it
    if (transfers.data?.items.length === 1 && transferPage > 1) setTransferPage(transferPage - 1);
    refresh();
  }

  async function setArchived(wallet, archived) {
    try {
      await updateWallet(wallet._id, { archived });
      toast.success(archived ? t('wallets.archived') : t('wallets.restored'));
      refresh();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }

  return {
    wallets,
    active,
    canTransfer: active.length >= 2,
    transfers,
    setTransferPage,
    refresh,
    showNewTransfer,
    showTransferDeleted,
    setArchived,
  };
}
