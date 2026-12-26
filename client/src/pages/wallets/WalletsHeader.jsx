import { useTranslation } from 'react-i18next';
import Button from '../../components/Button/Button.jsx';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';
import WalletsTotal from './WalletsTotal.jsx';

// The top of the Wallets page: how many wallets there are, the money in all of them together, and the buttons.
// data: what useWallets gives. onOpen(dialog) opens one of the dialogs of the page (WalletDialogs.jsx).
export default function WalletsHeader({ data, onOpen }) {
  const { t } = useTranslation();
  const { wallets, canTransfer } = data;
  const ready = !wallets.loading && !wallets.error;
  const count = (number) => ` · ${t('wallets.count', { count: number })}`;

  return (
    <PageHeader
      icon="wallet"
      title={t('nav.wallets')}
      subtitle={ready ? t('wallets.subtitle') + count(wallets.data.length) : t('wallets.subtitle')}
      subtitleReserve={ready ? undefined : count(10)}
      stats={ready ? <WalletsTotal wallets={wallets.data} /> : null}
    >
      <Button
        needsNetwork
        variant="secondary"
        icon="transfer"
        disabled={!canTransfer}
        title={ready && !canTransfer ? t('wallets.transfer.needTwo') : undefined}
        onClick={() => onOpen({ type: 'transfer' })}
      >
        {t('wallets.transfer.open')}
      </Button>
      <Button needsNetwork icon="plus" disabled={!ready} onClick={() => onOpen({ type: 'form', wallet: null })}>
        {t('wallets.new')}
      </Button>
    </PageHeader>
  );
}
