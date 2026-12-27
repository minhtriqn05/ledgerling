import { useTranslation } from 'react-i18next';
import type { Wallet } from '../../api/types.ts';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import CardGrid from '../../components/CardGrid/CardGrid.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import TransferHistory from './TransferHistory.tsx';
import WalletCard from './WalletCard.tsx';
import styles from './WalletList.module.css';
import type { useWallets } from './useWallets.ts';

const CARD_WIDTH = '300px';

interface WalletCardsProps {
  wallets: Wallet[];
  setArchived: (wallet: Wallet, archived: boolean) => void;
  onOpen: Dialogs['open'];
}

function WalletCards({ wallets, setArchived, onOpen }: WalletCardsProps) {
  return (
    <CardGrid items={wallets} minWidth={CARD_WIDTH}>
      {(wallet) => (
        <WalletCard
          wallet={wallet}
          onEdit={() => onOpen('form', { wallet })}
          onArchive={() => setArchived(wallet, true)}
          onRestore={() => setArchived(wallet, false)}
          onDelete={() => onOpen('delete', { wallet })}
        />
      )}
    </CardGrid>
  );
}

// The wallets in use, the transfers between them, and the archived wallets; before that the loading or the error state.
// There is no empty state: every user has at least the Cash wallet.
// data: what useWallets gives. onOpen(name, what) opens one of the dialogs of the page (WalletDialogs.tsx).
export default function WalletList({ data, onOpen }: { data: ReturnType<typeof useWallets>; onOpen: Dialogs['open'] }) {
  const { t } = useTranslation();
  const { wallets, active, canTransfer, transfers, setArchived } = data;

  if (wallets.loading) return <LoadingState skeleton="cards" minWidth={CARD_WIDTH} height="324px">{t('wallets.loading')}</LoadingState>;
  if (wallets.error) return <ErrorState message={wallets.error} onRetry={wallets.reload} />;

  // Neither loading nor failed: the wallets are there
  const archived = wallets.data!.filter((wallet) => wallet.archived);

  return (
    <>
      <WalletCards wallets={active} setArchived={setArchived} onOpen={onOpen} />

      <TransferHistory
        state={transfers}
        canTransfer={canTransfer}
        onPage={transfers.setPage}
        onDelete={(transfer) => onOpen('deleteTransfer', { transfer })}
      />

      {archived.length > 0 && (
        <section className={styles.archived} aria-labelledby="wallets-archived">
          <div>
            <h2 id="wallets-archived" className={styles.title}>
              {t('wallets.archivedTitle')}
            </h2>
            <p className={styles.hint}>{t('wallets.archivedHint')}</p>
          </div>
          <WalletCards wallets={archived} setArchived={setArchived} onOpen={onOpen} />
        </section>
      )}
    </>
  );
}
