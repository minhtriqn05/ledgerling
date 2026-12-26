import { useTranslation } from 'react-i18next';
import { recentOf } from '../../data/queries.js';
import { useTransactionList } from '../../data/useTransactionList.js';
import { formatMonth, formatMonthTitle } from '../../utils/vnDate.js';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import CardNote from './CardNote.jsx';
import TransactionRows from './TransactionRows.jsx';
import ViewAllButton from './ViewAllButton.jsx';

// "Recent transactions" card: the newest transactions of the month, as rows like on a bank statement.
export default function RecentTransactions({ month }) {
  const { t } = useTranslation();
  const { data, loading, error, reload } = useTransactionList(recentOf(month));

  function renderBody() {
    if (loading) return <LoadingState skeleton="rows" count={5}>{t('transactions.loading')}</LoadingState>;
    if (error) return <CardNote text={t('dashboard.recentFailed')} onRetry={reload} />;
    if (data.items.length === 0) return <CardNote text={t('transactions.noneInMonth', { month: formatMonth(month) })} />;
    return <TransactionRows transactions={data.items} />;
  }

  return (
    <CollapsibleCard
      id="dashboard.recent"
      icon="transactions"
      tone="teal"
      title={t('dashboard.recent')}
      subtitle={formatMonthTitle(month)}
      actions={<ViewAllButton to="/transactions" />}
    >
      {renderBody()}
    </CollapsibleCard>
  );
}
