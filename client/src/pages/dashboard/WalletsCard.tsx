import { useTranslation } from 'react-i18next';
import { allWallets } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { formatVnd } from '../../utils/format.ts';
import { activeWallets, availableIn, walletIcon, walletTotals } from '../../utils/wallets.ts';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.tsx';
import Icon from '../../components/Icon.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import CardNote from './CardNote.tsx';
import ViewAllButton from './ViewAllButton.tsx';
import styles from './WalletsCard.module.css';

// "Your wallets" card: the money that can be used in all the wallets together (the balance minus what is set aside for
// savings), the balance and what is set aside, and how much can be used in each wallet.
export default function WalletsCard() {
  const { t } = useTranslation();
  const { data: wallets, loading, error, reload } = useAnswer(allWallets);

  function renderBody() {
    if (loading) return <LoadingState skeleton="rows" count={4}>{t('wallets.loading')}</LoadingState>;
    if (error) return <CardNote text={t('wallets.loadFailed')} onRetry={reload} />;

    // Not loading and no error: the answer is there
    const totals = walletTotals(wallets!);
    return (
      <>
        <p className={styles.total}>
          <span className="eyebrow">{t('wallets.availableAll')}</span>
          <strong data-testid="wallets-available">{formatVnd(totals.available)}</strong>
          <span className={styles.split}>
            <span>
              {t('wallets.actual')} <b data-testid="wallets-total">{formatVnd(totals.balance)}</b>
            </span>
            <span>
              {t('wallets.saved')} <b>{formatVnd(totals.saved)}</b>
            </span>
          </span>
        </p>
        <ul className={styles.list}>
          {activeWallets(wallets!).map((wallet) => (
            <li key={wallet._id} className={styles.row} style={{ '--tone': wallet.color }}>
              <span className={styles.tile} aria-hidden="true">
                <Icon name={walletIcon(wallet.type)} size={16} />
              </span>
              <span className={styles.name}>{wallet.name}</span>
              <span className={styles.amount}>{formatVnd(availableIn(wallet))}</span>
            </li>
          ))}
        </ul>
      </>
    );
  }

  return (
    <CollapsibleCard id="dashboard.wallets" title={t('wallets.yours')} actions={<ViewAllButton to="/wallets" />}>
      {renderBody()}
    </CollapsibleCard>
  );
}
