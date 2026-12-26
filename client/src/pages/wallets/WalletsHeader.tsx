import { useTranslation } from 'react-i18next';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import Button from '../../components/Button/Button.tsx';
import PageHeader from '../../components/PageHeader/PageHeader.tsx';
import WalletsTotal from './WalletsTotal.tsx';
import type { useWallets } from './useWallets.ts';

// The top of the Wallets page: how many wallets there are, the money in all of them together, and the buttons.
// data: what useWallets gives. onOpen(name, what) opens one of the dialogs of the page (WalletDialogs.tsx).
export default function WalletsHeader({ data, onOpen }: { data: ReturnType<typeof useWallets>; onOpen: Dialogs['open'] }) {
  const { t } = useTranslation();
  const { wallets, canTransfer } = data;
  const ready = !wallets.loading && !wallets.error;
  const count = (number: number) => ` · ${t('wallets.count', { count: number })}`;

  return (
    <PageHeader
      icon="wallet"
      title={t('nav.wallets')}
      subtitle={ready ? t('wallets.subtitle') + count(wallets.data!.length) : t('wallets.subtitle')}
      subtitleReserve={ready ? undefined : count(3)}
      stats={wallets.error ? null : <WalletsTotal wallets={wallets.data} />}
    >
      {/* With one wallet there is nothing to transfer between; the card of the transfers says so (TransferHistory.tsx) */}
      {(!ready || canTransfer) && (
        <Button needsNetwork variant="secondary" icon="transfer" disabled={!canTransfer} onClick={() => onOpen('transfer')}>
          {t('wallets.transfer.open')}
        </Button>
      )}
      <Button needsNetwork icon="plus" disabled={!ready} onClick={() => onOpen('form', { wallet: null })}>
        {t('wallets.new')}
      </Button>
    </PageHeader>
  );
}
