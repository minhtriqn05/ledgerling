import { useTranslation } from 'react-i18next';
import { latestTransactions } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import { SideSection } from '../../components/PageSection/PageSection.tsx';
import TransactionLines from '../../components/TransactionLine/TransactionLine.tsx';
import ViewAllButton from '../dashboard/ViewAllButton.tsx';

// The newest transactions of all accounts, whatever month they are of
export default function LatestMoves() {
  const { t } = useTranslation();
  const { data, error, reload } = useAnswer(latestTransactions);
  if (data?.items.length === 0) return null;
  return (
    <SideSection title={t('wallets.latest')} text={t('wallets.latestText')} actions={<ViewAllButton to="/transactions" />}>
      {error && <ErrorState message={error} onRetry={reload} />}
      {!data && !error && (
        <LoadingState skeleton="rows" height="64px">
          {t('transactions.loading')}
        </LoadingState>
      )}
      {data && <TransactionLines transactions={data.items} showDate />}
    </SideSection>
  );
}
