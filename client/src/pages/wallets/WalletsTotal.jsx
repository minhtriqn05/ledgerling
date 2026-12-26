import { useTranslation } from 'react-i18next';
import { formatPercent, formatVnd } from '../../utils/format.js';
import { walletTotals } from '../../utils/wallets.js';
import Legend from '../../components/Chart/Legend.jsx';
import LargeAmount from './LargeAmount.jsx';
import styles from './WalletsTotal.module.css';

// A thin bar with how the balance is split: one piece per wallet that holds money, and its share in words below
function Split({ wallets }) {
  const held = wallets.reduce((sum, wallet) => sum + wallet.balance, 0);
  return (
    <div className={styles.split}>
      <span className={styles.bar} aria-hidden="true">
        {wallets.map((wallet) => (
          <i key={wallet._id} style={{ flexGrow: wallet.balance, background: wallet.color }} />
        ))}
      </span>
      <Legend
        items={wallets.map(({ _id, name, color, balance }) => ({
          key: _id,
          name,
          color,
          value: <b>{formatPercent(Math.round((balance / held) * 100))}</b>,
        }))}
      />
    </div>
  );
}

// The numbers of the Wallets page: the money that can be used in all the wallets together, the two numbers behind it (the
// balance and what is set aside for savings), and how the balance is split between the wallets
export default function WalletsTotal({ wallets }) {
  const { t } = useTranslation();
  const totals = walletTotals(wallets);
  const holding = wallets.filter((wallet) => wallet.balance > 0);

  return (
    <section className={styles.total} aria-label={t('wallets.totalAll')}>
      <div className={styles.numbers}>
        <span className="eyebrow">{t('wallets.availableAll')}</span>
        <strong data-testid="wallets-available">
          <LargeAmount value={totals.available} />
        </strong>
        <span className={styles.details}>
          <span>
            {t('wallets.actual')} <b data-testid="wallets-total">{formatVnd(totals.balance)}</b>
          </span>
          <span>
            {t('wallets.saved')} <b data-testid="wallets-saved">{formatVnd(totals.saved)}</b>
          </span>
        </span>
      </div>
      {holding.length > 0 && <Split wallets={holding} />}
    </section>
  );
}
