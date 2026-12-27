import { useTranslation } from 'react-i18next';
import { currentMonth } from '../../utils/vnDate.ts';
import LargeAmount from '../../components/Amount/LargeAmount.tsx';
import Vnd from '../../components/Amount/Vnd.tsx';
import CountUp from '../../components/Motion/CountUp.tsx';
import { WaitingText } from '../../components/Skeleton/Skeleton.tsx';
import styles from './DashboardHero.module.css';
import type { DashboardNumbers } from './waitingSummary.ts';

const largeAmount = (value: number) => <LargeAmount value={value} />;

// The one number the page leads with: the money that can be used, on the terraces under the light of this hour. The line below
// says where it comes from: the balance minus what is set aside. It is always the money of today, so beside the numbers of
// another month it says "now".
// While the numbers load they are undefined (waitingSummary.ts), and their places are kept.
export default function DashboardHero({ month, accounts }: { month: string; accounts: NonNullable<DashboardNumbers['accounts']> }) {
  const { t } = useTranslation();
  const { available, balance, saved } = accounts;
  const label = t(month === currentMonth() ? 'wallets.available' : 'dashboard.now.available');

  return (
    <section className={styles.money} aria-label={label}>
      <span className={styles.label}>{label}</span>
      <strong data-testid="stat-available" className={styles.available}>
        {available === undefined ? <WaitingText /> : <CountUp value={available} format={largeAmount} />}
      </strong>
      <span className={styles.split}>
        <span>
          {t('wallets.actual')}{' '}
          <b data-testid="stat-actual">
            <Vnd value={balance} />
          </b>
        </span>
        <span className={styles.minus} aria-hidden="true">
          −
        </span>
        <span>
          {t('wallets.saved')}{' '}
          <b data-testid="stat-saved">
            <Vnd value={saved} />
          </b>
        </span>
      </span>
    </section>
  );
}
