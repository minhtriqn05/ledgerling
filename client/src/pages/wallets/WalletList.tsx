import { useTranslation } from 'react-i18next';
import type { Wallet } from '../../api/types.ts';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import Button from '../../components/Button/Button.tsx';
import CardGrid from '../../components/CardGrid/CardGrid.tsx';
import PageSection from '../../components/PageSection/PageSection.tsx';
import LatestMoves from './LatestMoves.tsx';
import TransferHistory from './TransferHistory.tsx';
import WalletCard from './WalletCard.tsx';
import WalletSection from './WalletSection.tsx';
import WalletTools from './WalletTools.tsx';
import type { useWallets } from './useWallets.ts';

interface WalletListProps {
  data: ReturnType<typeof useWallets>;
  onOpen: Dialogs['open'];
}

// The accounts in use, what moved last, the transfers between them, and the archived accounts.
// data: what useWallets gives. onOpen(name, what) opens one of the dialogs of the page (WalletDialogs.tsx).
export default function WalletList({ data, onOpen }: WalletListProps) {
  const { t } = useTranslation();
  const { wallets, canTransfer, transfers, transfersPlace, alone, setArchived } = data;
  const archived = wallets.data?.filter((wallet) => wallet.archived) ?? [];
  const toolsOf = (wallet: Wallet) => (
    <WalletTools
      wallet={wallet}
      onEdit={() => onOpen('form', { wallet })}
      onArchive={() => setArchived(wallet, true)}
      onRestore={() => setArchived(wallet, false)}
      onDelete={() => onOpen('delete', { wallet })}
    />
  );

  return (
    <>
      <WalletSection
        title={t('wallets.accounts')}
        wallets={wallets}
        toolsOf={toolsOf}
        actions={
          <>
            {/* With one account there is nothing to transfer between; the part with the transfers says so (TransferHistory.tsx) */}
            {canTransfer && (
              <Button size="sm" variant="secondary" icon="transfer" onClick={() => onOpen('transfer')}>
                {t('wallets.transfer.open')}
              </Button>
            )}
            <Button needsNetwork size="sm" variant="secondary" icon="plus" disabled={!wallets.data} onClick={() => onOpen('form', { wallet: null })}>
              {t('wallets.new')}
            </Button>
          </>
        }
      />
      <LatestMoves />
      <TransferHistory
        state={transfers}
        place={transfersPlace}
        alone={alone}
        canTransfer={canTransfer}
        onDelete={(transfer) => onOpen('deleteTransfer', { transfer })}
      />
      {archived.length > 0 && (
        <PageSection title={t('wallets.archivedTitle')} text={t('wallets.archivedHint')}>
          <CardGrid items={archived} minWidth="330px">
            {(wallet) => <WalletCard wallet={wallet}>{toolsOf(wallet)}</WalletCard>}
          </CardGrid>
        </PageSection>
      )}
    </>
  );
}
