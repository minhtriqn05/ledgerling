import { useTranslation } from 'react-i18next';
import type { Transfer, Wallet } from '../../api/types.ts';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import OpenDialogs from '../../components/Dialog/OpenDialogs.tsx';
import DeleteTransferDialog from './DeleteTransferDialog.tsx';
import DeleteWalletDialog from './DeleteWalletDialog.tsx';
import TransferDialog from './TransferDialog.tsx';
import WalletFormDialog from './WalletFormDialog.tsx';
import type { useWallets } from './useWallets.ts';

// The dialogs of the Wallets page: form { wallet } (null for a new one), transfer, delete { wallet } and
// deleteTransfer { transfer }. data: what useWallets gives.
export default function WalletDialogs({ dialogs, data }: { dialogs: Dialogs; data: ReturnType<typeof useWallets> }) {
  const { t } = useTranslation();

  return (
    <OpenDialogs
      dialogs={dialogs}
      form={({ wallet }: { wallet: Wallet | null }, close, done) => (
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
      delete={({ wallet }: { wallet: Wallet }, close, done) => (
        <DeleteWalletDialog
          wallet={wallet}
          onDeleted={() => done(t('wallets.deleted'))}
          onArchived={() => done(t('wallets.archived'))}
          onClose={close}
        />
      )}
      deleteTransfer={({ transfer }: { transfer: Transfer }, close, done) => (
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
