import { useTranslation } from 'react-i18next';
import { walletTotals } from '../../utils/wallets.ts';
import PageHeader from '../../components/PageHeader/PageHeader.tsx';
import ThreeBalances from '../../components/ThreeBalances/ThreeBalances.tsx';
import type { useGoals } from './useGoals.ts';

// The head of the Savings page: what is set aside in all accounts together. wallets: what useAnswer gives.
export default function GoalsHeader({ wallets }: { wallets: ReturnType<typeof useGoals>['wallets'] }) {
  const { t } = useTranslation();
  return (
    <PageHeader
      object="piggy"
      title={t('nav.goals')}
      lead={<ThreeBalances lead="saved" balances={wallets.data ? walletTotals(wallets.data) : {}} testId="savings" />}
    />
  );
}
