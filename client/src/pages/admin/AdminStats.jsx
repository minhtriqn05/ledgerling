import { useTranslation } from 'react-i18next';
import { formatNumber } from '../../utils/format.js';
import { toChartData } from '../../utils/admin.js';
import Card, { CardHeader } from '../../components/Card/Card.jsx';
import CardRow from '../reports/CardRow.jsx';
import StatCard from '../reports/StatCard.jsx';
import CountLineChart from './AdminCharts.jsx';
import styles from './AdminStats.module.css';

// One line chart of the last 30 days in its card. days: [{ date, count }] as the API sends them, undefined while they load.
function ChartCard({ icon, tone, title, days, color, ariaLabel }) {
  const { t } = useTranslation();
  return (
    <Card>
      <CardHeader icon={icon} tone={tone} title={title} subtitle={t('admin.charts.last30')} />
      <CountLineChart data={days && toChartData(days)} name={title} color={color} ariaLabel={ariaLabel} />
    </Card>
  );
}

// The numbers of the site: three cards with the totals, then the new users and the transactions of every day.
// stats: null while they load: the places of the numbers are kept.
export default function AdminStats({ stats }) {
  const { t } = useTranslation();
  const total = (name) => (stats ? formatNumber(stats[name]) : undefined);

  return (
    <>
      <CardRow label={t('admin.stats.label')}>
        <StatCard tone="balance" icon="user" label={t('admin.stats.totalUsers')} value={total('totalUsers')} />
        <StatCard tone="neutral" icon="chart" label={t('admin.stats.activeUsers')} value={total('activeUsers7d')} />
        <StatCard
          tone="neutral"
          icon="transactions"
          label={t('admin.stats.totalTransactions')}
          value={total('totalTransactions')}
        />
      </CardRow>

      <div className={styles.charts}>
        <ChartCard
          icon="user"
          tone="mint"
          title={t('admin.charts.newUsers')}
          days={stats?.newUsersPerDay}
          color="--chart-3"
          ariaLabel={t('admin.charts.newUsersLabel')}
        />
        <ChartCard
          icon="transactions"
          tone="sky"
          title={t('admin.charts.transactions')}
          days={stats?.transactionsPerDay}
          color="--chart-1"
          ariaLabel={t('admin.charts.transactionsLabel')}
        />
      </div>
    </>
  );
}
