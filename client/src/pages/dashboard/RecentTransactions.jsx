import { useTranslation } from 'react-i18next';
import { getTransactions } from '../../api/transactions.js';
import { useLoad } from '../../hooks/useLoad.js';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import { formatMonth } from '../../utils/vnDate.js';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import CardNote from './CardNote.jsx';
import TransactionRows from './TransactionRows.jsx';
import ViewAllButton from './ViewAllButton.jsx';

const HOW_MANY = 5;

// "Recent transactions" card: the newest transactions of the month, as rows like on a bank statement.
// It loads its own data like the other dashboard cards, so a failed request only affects this card.
export default function RecentTransactions({ month }) {
  const { t } = useTranslation();
  const { data, loading, error, reload, refresh } = useLoad(() => getTransactions({ month, limit: HOW_MANY, sort: '-date' }), [month]);
  useLiveRefresh(['transactions', 'categories'], refresh);

  function renderBody() {
    if (loading) return <LoadingState skeleton="rows" count={3}>{t('transactions.loading')}</LoadingState>;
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
      subtitle={formatMonth(month)}
      actions={<ViewAllButton to="/transactions" />}
    >
      {renderBody()}
    </CollapsibleCard>
  );
}
