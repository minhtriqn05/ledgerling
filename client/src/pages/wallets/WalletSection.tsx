import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Wallet } from '../../api/types.ts';
import type { useAnswer } from '../../data/useAnswer.ts';
import { activeWallets } from '../../utils/wallets.ts';
import CardGrid from '../../components/CardGrid/CardGrid.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import PageSection from '../../components/PageSection/PageSection.tsx';
import WalletCard from './WalletCard.tsx';

interface WalletSectionProps {
  title: string;
  actions?: ReactNode;
  wallets: Pick<ReturnType<typeof useAnswer<Wallet[]>>, 'data' | 'loading' | 'error' | 'reload'>;
  slides?: boolean;
  toolsOf?: (wallet: Wallet) => ReactNode; // what can be done with each, only on the Wallets page
}

// The wallets in use, as a part of a page: loading, error or the cards. There is no empty state: every user has at least the Cash
// wallet.
export default function WalletSection({ title, actions, wallets, slides, toolsOf }: WalletSectionProps) {
  const { t } = useTranslation();

  function renderWallets() {
    if (wallets.error) return <ErrorState message={wallets.error} onRetry={wallets.reload} />;
    if (!wallets.data) return <LoadingState skeleton="cards" minWidth="330px" height="236px">{t('wallets.loading')}</LoadingState>;
    return (
      <CardGrid items={activeWallets(wallets.data)} minWidth="330px" slides={slides}>
        {(wallet) => <WalletCard wallet={wallet}>{toolsOf?.(wallet)}</WalletCard>}
      </CardGrid>
    );
  }

  return (
    <PageSection title={title} actions={actions}>
      {renderWallets()}
    </PageSection>
  );
}
