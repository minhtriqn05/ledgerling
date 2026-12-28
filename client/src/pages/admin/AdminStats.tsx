import { useTranslation } from 'react-i18next';
import type { AdminStats as Numbers } from '../../api/types.ts';
import type { useAnswer } from '../../data/useAnswer.ts';
import { toChartData } from '../../utils/admin.ts';
import { formatNumber } from '../../utils/format.ts';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import NumberRow from '../../components/NumberRow/NumberRow.tsx';
import PageSection, { TwoSections } from '../../components/PageSection/PageSection.tsx';
import { WaitingText } from '../../components/Skeleton/Skeleton.tsx';
import CountLineChart from './AdminCharts.tsx';

interface DaysProps {
  title: string;
  days?: Numbers['newUsersPerDay'];
  color: string;
  label: string;
}

// One line chart of the last 30 days. days: [{ date, count }] as the API sends them, undefined while they load.
function Days({ title, days, color, label }: DaysProps) {
  const { t } = useTranslation();
  return (
    <PageSection title={title} text={t('admin.charts.last30')}>
      <CountLineChart data={days && toChartData(days)} name={title} color={color} ariaLabel={label} />
    </PageSection>
  );
}

// The numbers of the site: the totals, then the new users and the transactions of every day. Their places are kept while they load.
export default function AdminStats({ stats: { data, error, reload } }: { stats: ReturnType<typeof useAnswer<Numbers>> }) {
  const { t } = useTranslation();
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const totals: [string, number | undefined][] = [
    ['admin.stats.totalUsers', data?.totalUsers],
    ['admin.stats.activeUsers', data?.activeUsers7d],
    ['admin.stats.totalTransactions', data?.totalTransactions],
  ];

  return (
    <>
      <PageSection title={t('admin.stats.label')}>
        <NumberRow label={t('admin.stats.label')}>
          {totals.map(([name, total]) => (
            <div key={name}>
              <span>{t(name)}</span>
              <strong>{total === undefined ? <WaitingText /> : formatNumber(total)}</strong>
            </div>
          ))}
        </NumberRow>
      </PageSection>
      <TwoSections>
        <Days title={t('admin.charts.newUsers')} days={data?.newUsersPerDay} color="--chart-spent" label={t('admin.charts.newUsersLabel')} />
        <Days title={t('admin.charts.transactions')} days={data?.transactionsPerDay} color="--chart-saved" label={t('admin.charts.transactionsLabel')} />
      </TwoSections>
    </>
  );
}
