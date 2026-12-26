import { useTranslation } from 'react-i18next';
import { formatDate, formatVnd } from '../../utils/format.js';
import Button from '../../components/Button/Button.jsx';
import Changing from '../../components/Changing/Changing.jsx';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.jsx';
import Icon from '../../components/Icon.jsx';
import IconButton from '../../components/IconButton/IconButton.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import Pager from '../../components/Pager/Pager.jsx';
import styles from './TransferHistory.module.css';

function WalletName({ wallet }) {
  return (
    <span className={styles.wallet} style={{ '--tone': wallet.color }}>
      <i aria-hidden="true" />
      {wallet.name}
    </span>
  );
}

// From which wallet to which, the day with the note, the amount, and the button that takes the transfer back
function TransferRow({ transfer, onDelete }) {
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

// The transfers, newest first. state: what useAnswer gives for a page of them. Its own states: loading, error, none yet, the rows.
// canTransfer: there are two wallets to move money between; without them the empty card says so.
export default function TransferHistory({ state, canTransfer, onPage, onDelete }) {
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
    if (data.items.length === 0) {
      return <p className={styles.note}>{canTransfer ? t('wallets.transfer.empty') : t('wallets.transfer.needTwo')}</p>;
    }

    return (
      <Changing busy={changing}>
        <ul className={styles.list}>
          {data.items.map((transfer) => (
            <TransferRow key={transfer._id} transfer={transfer} onDelete={() => onDelete(transfer)} />
          ))}
        </ul>
        {data.meta.totalPages > 1 && <Pager meta={data.meta} onPage={onPage} countKey="wallets.transfer.count" />}
      </Changing>
    );
  }

  return (
    <CollapsibleCard
      id="wallets.transfers"
      icon="transfer"
      tone="teal"
      title={t('wallets.transfer.history')}
      subtitle={t('wallets.transfer.historySubtitle')}
    >
      <p className={styles.explain}>{t('wallets.transfer.notCounted')}</p>
      {renderBody()}
    </CollapsibleCard>
  );
}
