import { useTranslation } from 'react-i18next';
import { walletTotals } from '../../utils/wallets.ts';
import PageHeader from '../../components/PageHeader/PageHeader.tsx';
import ThreeBalances from '../../components/ThreeBalances/ThreeBalances.tsx';
import type { useWallets } from './useWallets.ts';

// The head of the Wallets page: the money that is really in all accounts together. wallets: what useAnswer gives.
export default function WalletsHeader({ wallets }: { wallets: ReturnType<typeof useWallets>['wallets'] }) {
  const { t } = useTranslation();
  return (
    <PageHeader
      object="wallet"
      title={t('nav.wallets')}
      lead={<ThreeBalances lead="balance" balances={wallets.data ? walletTotals(wallets.data) : {}} testId="wallets" />}
    />
  );
}
