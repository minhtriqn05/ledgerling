import { useTranslation } from 'react-i18next';
import { recentOf } from '../../data/queries.ts';
import { useTransactionList } from '../../data/useTransactionList.ts';
import { formatMonth, formatMonthTitle } from '../../utils/vnDate.ts';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import CardNote from './CardNote.tsx';
import TransactionRows from './TransactionRows.tsx';
import ViewAllButton from './ViewAllButton.tsx';

// "Recent transactions" card: the newest transactions of the month, as rows like on a bank statement.
export default function RecentTransactions({ month }: { month: string }) {
  const { t } = useTranslation();
  const { data, loading, error, reload } = useTransactionList(recentOf(month));

  function renderBody() {
    if (loading) return <LoadingState skeleton="rows" count={5}>{t('transactions.loading')}</LoadingState>;
    if (error) return <CardNote text={t('dashboard.recentFailed')} onRetry={reload} />;
    // Not loading and no error: the answer is there
    if (data!.items.length === 0) return <CardNote text={t('transactions.noneInMonth', { month: formatMonth(month) })} />;
    return <TransactionRows transactions={data!.items} />;
  }

  return (
    <CollapsibleCard
      id="dashboard.recent"
      title={t('dashboard.recent')}
      subtitle={formatMonthTitle(month)}
      actions={<ViewAllButton to="/transactions" />}
    >
      {renderBody()}
    </CollapsibleCard>
  );
}
