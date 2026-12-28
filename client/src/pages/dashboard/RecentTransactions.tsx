import { useTranslation } from 'react-i18next';
import { recentOf } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { currentMonth, formatMonth, formatMonthInside } from '../../utils/vnDate.ts';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import PageSection from '../../components/PageSection/PageSection.tsx';
import TransactionLines from '../../components/TransactionLine/TransactionLine.tsx';
import CardNote from './CardNote.tsx';
import ViewAllButton from './ViewAllButton.tsx';

function Recent({ month }: { month: string }) {
  const { t } = useTranslation();
  const { data, loading, error, reload } = useAnswer(recentOf(month));
  if (error) return <CardNote text={t('dashboard.recentFailed')} onRetry={reload} />;
  if (loading || !data) return <LoadingState skeleton="rows" count={8} height="64px">{t('transactions.loading')}</LoadingState>;
  if (data.items.length === 0) return <CardNote text={t('transactions.noneInMonth', { month: formatMonth(month) })} />;
  return <TransactionLines transactions={data.items} />;
}

// The newest transactions of the month
export default function RecentTransactions({ month }: { month: string }) {
  const { t } = useTranslation();
  const title = month === currentMonth() ? t('dashboard.recent') : t('dashboard.endOf', { month: formatMonthInside(month) });
  return (
    <PageSection title={title} actions={<ViewAllButton to={`/transactions?month=${month}`} />}>
      <Recent month={month} />
    </PageSection>
  );
}
