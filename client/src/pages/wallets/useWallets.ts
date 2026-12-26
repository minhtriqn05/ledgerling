import { useTranslation } from 'react-i18next';
import type { Transfer, Wallet } from '../../api/types.ts';
import { updateWallet } from '../../api/wallets.ts';
import { useToast } from '../../context/ToastContext.tsx';
import { changeIn, takeFromPages } from '../../data/patch.ts';
import { allWallets, transfersOn } from '../../data/queries.ts';
import { useAnswer, useChoices } from '../../data/useAnswer.ts';
import { usePagedAnswer } from '../../data/usePagedAnswer.ts';
import { useQuickChange } from '../../hooks/useQuickChange.ts';
import { activeWallets } from '../../utils/wallets.ts';

// Archives a wallet or brings it back: action() asks the API, show() changes its card before the answer
export const archiving = ({ _id }: Pick<Wallet, '_id'>, archived: boolean) => ({
  action: () => updateWallet(_id, { archived }),
  show: () => changeIn<Wallet>(allWallets.key, _id, { archived }),
});

// The wallets, and one page of the transfers between them. active: the cards of the wallets in use. choices: those a transfer
// can go between.
export function useWallets() {
  const { t } = useTranslation();
  const toast = useToast();
  const quickChange = useQuickChange();
  const wallets = useAnswer(allWallets);
  const transfers = usePagedAnswer(transfersOn);
  const active = activeWallets(wallets.data ?? []);
  const choices = activeWallets(useChoices(allWallets).data ?? []);

  async function setArchived(wallet: Wallet, archived: boolean) {
    const { show, action } = archiving(wallet, archived);
    const saved = await quickChange(show, action);
    if (saved) toast.success(archived ? t('wallets.archived') : t('wallets.restored'));
  }

  // Takes a transfer out of the list at once, and returns what brings it back
  const showTransferGone = ({ _id }: Pick<Transfer, '_id'>) => takeFromPages(['transfers'], _id);

  const canTransfer = choices.length >= 2;
  return { wallets, active, choices, canTransfer, transfers, showTransferGone, setArchived };
}
