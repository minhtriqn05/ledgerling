import { useTranslation } from 'react-i18next';
import type { AdminStats as Numbers } from '../../api/types.ts';
import { formatNumber } from '../../utils/format.ts';
import { toChartData } from '../../utils/admin.ts';
import Card, { CardHeader } from '../../components/Card/Card.tsx';
import CardRow from '../reports/CardRow.tsx';
import StatCard from '../reports/StatCard.tsx';
import CountLineChart from './AdminCharts.tsx';
import styles from './AdminStats.module.css';

interface ChartCardProps {
  title: string;
  days: Numbers['newUsersPerDay'] | undefined;
  color: string;
  ariaLabel: string;
}

// One line chart of the last 30 days in its card. days: [{ date, count }] as the API sends them, undefined while they load.
function ChartCard({ title, days, color, ariaLabel }: ChartCardProps) {
  const { t } = useTranslation();
  return (
    <Card>
      <CardHeader title={title} subtitle={t('admin.charts.last30')} />
      <CountLineChart data={days && toChartData(days)} name={title} color={color} ariaLabel={ariaLabel} />
    </Card>
  );
}

// The numbers of the site: three cards with the totals, then the new users and the transactions of every day.
// stats: null while they load: the places of the numbers are kept.
export default function AdminStats({ stats }: { stats: Numbers | null }) {
  const { t } = useTranslation();
  const total = (name: 'totalUsers' | 'activeUsers7d' | 'totalTransactions') => (stats ? formatNumber(stats[name]) : undefined);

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
          title={t('admin.charts.newUsers')}
          days={stats?.newUsersPerDay}
          color="--chart-3"
          ariaLabel={t('admin.charts.newUsersLabel')}
        />
        <ChartCard
          title={t('admin.charts.transactions')}
          days={stats?.transactionsPerDay}
          color="--chart-1"
          ariaLabel={t('admin.charts.transactionsLabel')}
        />
      </div>
    </>
  );
}
