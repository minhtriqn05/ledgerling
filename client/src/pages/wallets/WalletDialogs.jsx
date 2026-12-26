import { useTranslation } from 'react-i18next';
import OpenDialogs from '../../components/Dialog/OpenDialogs.jsx';
import DeleteTransferDialog from './DeleteTransferDialog.jsx';
import DeleteWalletDialog from './DeleteWalletDialog.jsx';
import TransferDialog from './TransferDialog.jsx';
import WalletFormDialog from './WalletFormDialog.jsx';

// The dialogs of the Wallets page: form { wallet } (null for a new one), transfer, delete { wallet } and
// deleteTransfer { transfer }. data: what useWallets gives.
export default function WalletDialogs({ dialogs, data }) {
  const { t } = useTranslation();

  return (
    <OpenDialogs
      dialogs={dialogs}
      form={({ wallet }, close, done) => (
        <WalletFormDialog wallet={wallet} onSaved={() => done(t(wallet ? 'wallets.updated' : 'wallets.added'))} onClose={close} />
      )}
      transfer={(_, close, done) => (
        <TransferDialog
          wallets={data.choices}
          onSaved={() => {
            data.transfers.setPage(1); // the newest transfer is on the first page
            done(t('wallets.transfer.done'));
          }}
          onClose={close}
        />
      )}
      delete={({ wallet }, close, done) => (
        <DeleteWalletDialog
          wallet={wallet}
          onDeleted={() => done(t('wallets.deleted'))}
          onArchived={() => done(t('wallets.archived'))}
          onClose={close}
        />
      )}
      deleteTransfer={({ transfer }, close, done) => (
        <DeleteTransferDialog
          transfer={transfer}
          show={() => data.showTransferGone(transfer)}
          onDeleted={() => done(t('wallets.transfer.deleted'))}
          onClose={close}
        />
      )}
    />
  );
}
