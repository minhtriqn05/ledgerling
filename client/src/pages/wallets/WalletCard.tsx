import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Wallet } from '../../api/types.ts';
import type { Shown } from '../../data/patch.ts';
import { formatVnd } from '../../utils/format.ts';
import { lockedWhile } from '../../utils/locked.ts';
import { availableIn } from '../../utils/wallets.ts';
import Icon from '../../components/Icon.tsx';
import { BALANCES, BalanceBar } from '../../components/ThreeBalances/ThreeBalances.tsx';
import styles from './WalletCard.module.css';
import { walletPicture } from './walletPictures.ts';

interface WalletCardProps {
  wallet: Shown<Wallet>;
  children?: ReactNode; // what can be done with it (WalletTools.tsx), only on the Wallets page
}

// One wallet, with one of the four lights of the valley on it. It leads with the money that can be used (Có thể sử dụng): the
// balance (Số dư thực tế, the money really there) minus what is set aside for savings goals (Đã để dành). A press on it shows its
// transactions. While it is being saved (data/patch.ts) it is locked, like a Card.
export default function WalletCard({ wallet, children }: WalletCardProps) {
  const { t } = useTranslation();
  const { _id, name, balance, saved = 0 } = wallet;
  const available = availableIn(wallet);

  return (
    <article
      data-tools
      className={`${styles.card} ${wallet.archived ? styles.archived : ''}`}
      style={{ '--picture': `url(${walletPicture(wallet)})` }}
      data-testid="wallet-card"
      {...lockedWhile(wallet.saving)}
    >
      <h3 className={styles.name}>
        <Link to={`/transactions?wallet=${_id}`}>{name}</Link>
      </h3>
      {children && <span className={styles.tools}>{children}</span>}

      <div className={styles.lead}>
        <small data-balance="available">
          <Icon name={BALANCES.available.icon} size={17} />
          {t(BALANCES.available.label)}
        </small>
        <strong data-testid="wallet-available">{formatVnd(available)}</strong>
      </div>
      <BalanceBar available={available} saved={saved} className={styles.bar} />
      <dl>
        <div data-balance="saved">
          <dt>
            <Icon name={BALANCES.saved.icon} size={16} />
            {t(BALANCES.saved.label)}
          </dt>
          <dd data-testid="wallet-saved">{formatVnd(saved)}</dd>
        </div>
        <div data-balance="balance">
          <dt>
            <Icon name={BALANCES.balance.icon} size={16} />
            {t(BALANCES.balance.label)}
          </dt>
          <dd data-testid="wallet-balance">{formatVnd(balance)}</dd>
        </div>
      </dl>
    </article>
  );
}
