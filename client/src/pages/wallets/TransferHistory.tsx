import { useTranslation } from 'react-i18next';
import type { Transfer, WalletSummary } from '../../api/types.ts';
import { formatDate, formatVnd } from '../../utils/format.ts';
import Button from '../../components/Button/Button.tsx';
import Changing from '../../components/Changing/Changing.tsx';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.tsx';
import Icon from '../../components/Icon.tsx';
import IconButton from '../../components/IconButton/IconButton.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import Pager from '../../components/Pager/Pager.tsx';
import styles from './TransferHistory.module.css';
import type { useWallets } from './useWallets.ts';

function WalletName({ wallet }: { wallet: WalletSummary }) {
  return (
    <span className={styles.wallet} style={{ '--tone': wallet.color }}>
      <i aria-hidden="true" />
      {wallet.name}
    </span>
  );
}

// From which wallet to which, the day with the note, the amount, and the button that takes the transfer back
function TransferRow({ transfer, onDelete }: { transfer: Transfer; onDelete: () => void }) {
  const { t } = useTranslation();
  const { from, to, note } = transfer;
  return (
    <li className={styles.row}>
      <span className={styles.route}>
        <WalletName wallet={from} />
        <Icon name="arrowRight" size={14} />
        <WalletName wallet={to} />
      </span>
      <span className={styles.meta}>
        {formatDate(transfer.date)}
        {note && ` · ${note}`}
      </span>
      <strong className={styles.amount}>{formatVnd(transfer.amount)}</strong>
      <IconButton
        needsNetwork
        icon="trash"
        danger
        label={t('wallets.transfer.deleteName', { from: from.name, to: to.name })}
        onClick={onDelete}
      />
    </li>
  );
}

interface TransferHistoryProps {
  state: ReturnType<typeof useWallets>['transfers'];
  canTransfer: boolean;
  onPage: (page: number) => void;
  onDelete: (transfer: Transfer) => void;
}

// The transfers, newest first. state: what useAnswer gives for a page of them. Its own states: loading, error, none yet, the rows.
// canTransfer: there are two wallets to move money between; without them the empty card says so.
export default function TransferHistory({ state, canTransfer, onPage, onDelete }: TransferHistoryProps) {
  const { t } = useTranslation();
  const { data, loading, error, reload, changing } = state;

  function renderBody() {
    if (loading) return <LoadingState skeleton="rows" count={2}>{t('wallets.transfer.loading')}</LoadingState>;
    if (error) {
      return (
        <div className={styles.invite}>
          <p className={styles.note}>{t('wallets.transfer.loadFailed')}</p>
          <Button variant="secondary" size="sm" onClick={reload}>
            {t('common.tryAgain')}
          </Button>
        </div>
      );
    }
    // Neither loading nor failed: the page is there
    const { items, meta } = data!;
    if (items.length === 0) {
      return <p className={styles.note}>{canTransfer ? t('wallets.transfer.empty') : t('wallets.transfer.needTwo')}</p>;
    }

    return (
      <Changing busy={changing}>
        <ul className={styles.list}>
          {items.map((transfer) => (
            <TransferRow key={transfer._id} transfer={transfer} onDelete={() => onDelete(transfer)} />
          ))}
        </ul>
        {(meta.totalPages ?? 1) > 1 && <Pager meta={meta} onPage={onPage} countKey="wallets.transfer.count" />}
      </Changing>
    );
  }

  return (
    <CollapsibleCard
      id="wallets.transfers"
      title={t('wallets.transfer.history')}
      subtitle={t('wallets.transfer.historySubtitle')}
    >
      <p className={styles.explain}>{t('wallets.transfer.notCounted')}</p>
      {renderBody()}
    </CollapsibleCard>
  );
}
