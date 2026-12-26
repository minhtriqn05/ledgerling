import { useTranslation } from 'react-i18next';
import CardGrid from '../../components/CardGrid/CardGrid.jsx';
import ErrorState from '../../components/ErrorState/ErrorState.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import TransferHistory from './TransferHistory.jsx';
import WalletCard from './WalletCard.jsx';
import styles from './WalletList.module.css';

const CARD_WIDTH = '300px';

function WalletCards({ wallets, setArchived, onOpen }) {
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
// data: what useWallets gives. onOpen(name, what) opens one of the dialogs of the page (WalletDialogs.jsx).
export default function WalletList({ data, onOpen }) {
  const { t } = useTranslation();
  const { wallets, active, canTransfer, transfers, setArchived } = data;

  if (wallets.loading) return <LoadingState skeleton="cards" minWidth={CARD_WIDTH} height="324px">{t('wallets.loading')}</LoadingState>;
  if (wallets.error) return <ErrorState message={wallets.error} onRetry={wallets.reload} />;

  const archived = wallets.data.filter((wallet) => wallet.archived);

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
