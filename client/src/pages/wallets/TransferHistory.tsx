import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { Transfer, WalletSummary } from '../../api/types.ts';
import { formatDate, formatVnd } from '../../utils/format.ts';
import Button from '../../components/Button/Button.tsx';
import Changing from '../../components/Changing/Changing.tsx';
import Icon from '../../components/Icon.tsx';
import IconButton from '../../components/IconButton/IconButton.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import { SideSection } from '../../components/PageSection/PageSection.tsx';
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
  place: RefObject<HTMLDivElement | null>;
  alone: boolean;
  canTransfer: boolean;
  onDelete: (transfer: Transfer) => void;
}

// The transfers, newest first. state: what usePagedAnswer gives for them. Its own states: loading, error, none yet, the rows.
// place: tells the page when this is near the window (useWallets.ts). alone: there is a single wallet, so there cannot be any.
// canTransfer: there are two wallets to move money between; without them the empty card says so.
export default function TransferHistory({ state, place, alone, canTransfer, onDelete }: TransferHistoryProps) {
  const { t } = useTranslation();
  const { data, error, reload, changing, setPage } = state;

  function renderBody() {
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
    if (alone) return <p className={styles.note}>{t('wallets.transfer.needTwo')}</p>;
    // Also before it is asked for
    if (!data) return <LoadingState skeleton="rows" count={2}>{t('wallets.transfer.loading')}</LoadingState>;
    const { items, meta } = data;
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
        {(meta.totalPages ?? 1) > 1 && <Pager meta={meta} onPage={setPage} countKey="wallets.transfer.count" />}
      </Changing>
    );
  }

  return (
    <SideSection title={t('wallets.transfer.history')} text={t('wallets.transfer.notCounted')}>
      <div ref={place}>{renderBody()}</div>
    </SideSection>
  );
}
