import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { Transfer, Wallet } from '../../api/types.ts';
import { updateWallet } from '../../api/wallets.ts';
import { useToast } from '../../context/ToastContext.tsx';
import { changeIn, takeFromPages } from '../../data/patch.ts';
import { allWallets, transfersOn } from '../../data/queries.ts';
import { useAnswer, useChoices } from '../../data/useAnswer.ts';
import { usePagedAnswer } from '../../data/usePagedAnswer.ts';
import { NEAR, useOnScreen } from '../../hooks/useOnScreen.ts';
import { useQuickChange } from '../../hooks/useQuickChange.ts';
import { activeWallets } from '../../utils/wallets.ts';

// Archives a wallet or brings it back: action() asks the API, show() changes its card before the answer
export const archiving = ({ _id }: Pick<Wallet, '_id'>, archived: boolean) => ({
  action: () => updateWallet(_id, { archived }),
  show: () => changeIn<Wallet>(allWallets.key, _id, { archived }),
});

// The wallets, and one page of the transfers between them. choices: those a transfer can go between. transfersPlace: the element the
// transfers will be in. alone: with a single wallet there are none, as a wallet that money was moved to cannot be deleted.
export function useWallets() {
  const { t } = useTranslation();
  const toast = useToast();
  const quickChange = useQuickChange();
  const wallets = useAnswer(allWallets);
  const alone = wallets.data?.length === 1;
  const transfersPlace = useRef<HTMLDivElement>(null);
  const near = useOnScreen(transfersPlace, NEAR);
  const transfers = usePagedAnswer(transfersOn, { enabled: near && !alone && (wallets.data !== null || Boolean(wallets.error)) });
  const choices = activeWallets(useChoices(allWallets).data ?? []);

  async function setArchived(wallet: Wallet, archived: boolean) {
    const { show, action } = archiving(wallet, archived);
    const saved = await quickChange(show, action);
    if (saved) toast.success(archived ? t('wallets.archived') : t('wallets.restored'));
  }

  // Takes a transfer out of the list at once, and returns what brings it back
  const showTransferGone = ({ _id }: Pick<Transfer, '_id'>) => takeFromPages(['transfers'], _id);

  const canTransfer = choices.length >= 2;
  return { wallets, choices, alone, canTransfer, transfers, transfersPlace, showTransferGone, setArchived };
}
