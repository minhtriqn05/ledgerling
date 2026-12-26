import { useTranslation } from 'react-i18next';
import { formatSignedVnd, formatVnd } from '../../utils/format.js';
import { lockedWhile } from '../../utils/locked.js';
import { availableIn, walletIcon } from '../../utils/wallets.js';
import LargeAmount from '../../components/Amount/LargeAmount.jsx';
import Icon from '../../components/Icon.jsx';
import IconButton from '../../components/IconButton/IconButton.jsx';
import styles from './WalletCard.module.css';

// What came in or went out in total. Nothing at all has no plus or minus sign and no color.
function Flow({ label, amount, type }) {
  return (
    <span>
      <em>{label}</em>
      <b className={type === 'income' && amount > 0 ? styles.in : undefined}>{amount > 0 ? formatSignedVnd(amount, type) : formatVnd(0)}</b>
    </span>
  );
}

// One wallet, drawn like a real card: dark in both themes (data-tone), lit in the color of the wallet.
// The default wallet cannot be archived or deleted, so those buttons are not there. An archived wallet can only come back.
// It leads with the money that can be used (Có thể sử dụng): the balance (Số dư thực tế, the money really there) minus
// what is set aside for savings goals (Đã để dành). Money in and out counts debts too (borrowed, collected / lent, paid back).
// While it is being saved (data/patch.js) it is locked, like a Card.
export default function WalletCard({ wallet, onEdit, onArchive, onRestore, onDelete }) {
  const { t } = useTranslation();
  const { name } = wallet;

  return (
    <article
      className={`${styles.card} ${wallet.archived ? styles.archived : ''}`}
      style={{ '--tone': wallet.color }}
      data-tone="noir"
      data-testid="wallet-card"
      {...lockedWhile(wallet.saving)}
    >
      <div className={styles.top}>
        <span className={styles.tile} aria-hidden="true">
          <Icon name={walletIcon(wallet.type)} size={20} />
        </span>
        <div className={styles.names}>
          <h2 className={styles.name}>{name}</h2>
          <span className={styles.type}>
            {t(`wallets.type.${wallet.type}`)}
            {wallet.isDefault && <b className={styles.badge}>{t('wallets.defaultBadge')}</b>}
          </span>
        </div>
        <div className={styles.actions}>
          <IconButton needsNetwork icon="edit" label={t('common.editName', { name })} onClick={() => onEdit(wallet)} />
          {!wallet.isDefault && (
            <>
              {wallet.archived ? (
                <IconButton needsNetwork icon="repeat" label={t('wallets.restoreName', { name })} onClick={() => onRestore(wallet)} />
              ) : (
                <IconButton needsNetwork icon="archive" label={t('wallets.archiveName', { name })} onClick={() => onArchive(wallet)} />
              )}
              <IconButton needsNetwork icon="trash" danger label={t('common.deleteName', { name })} onClick={() => onDelete(wallet)} />
            </>
          )}
        </div>
      </div>

      <div className={styles.balance}>
        <span className="eyebrow">{t('wallets.available')}</span>
        <strong data-testid="wallet-available">
          <LargeAmount value={availableIn(wallet)} />
        </strong>
        <span className={styles.split}>
          <span>
            {t('wallets.actual')} <b data-testid="wallet-balance">{formatVnd(wallet.balance)}</b>
          </span>
          <span>
            {t('wallets.saved')} <b data-testid="wallet-saved">{formatVnd(wallet.saved ?? 0)}</b>
          </span>
        </span>
        <span className={styles.started}>{t('wallets.startedWith', { amount: formatVnd(wallet.initialBalance) })}</span>
      </div>

      <div className={styles.flows}>
        <Flow label={t('wallets.moneyIn')} amount={wallet.income + wallet.transfersIn + (wallet.debtIn ?? 0)} type="income" />
        <Flow label={t('wallets.moneyOut')} amount={wallet.expense + wallet.transfersOut + (wallet.debtOut ?? 0)} type="expense" />
      </div>
    </article>
  );
}
