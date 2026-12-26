import { AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../context/ToastContext.jsx';
import DeleteTransferDialog from './DeleteTransferDialog.jsx';
import DeleteWalletDialog from './DeleteWalletDialog.jsx';
import TransferDialog from './TransferDialog.jsx';
import WalletFormDialog from './WalletFormDialog.jsx';

// The dialogs of the Wallets page. dialog says which one is open: null, { type: 'form', wallet } (wallet = null for a new
// one), { type: 'transfer' }, { type: 'delete', wallet } or { type: 'deleteTransfer', transfer }.
// data: what useWallets gives.
export default function WalletDialogs({ dialog, data, onClose }) {
  const { t } = useTranslation();
  const toast = useToast();

  function closeAnd(update, message) {
    toast.success(message);
    onClose();
    update();
  }

  return (
    <AnimatePresence>
      {dialog?.type === 'form' && (
        <WalletFormDialog
          key="form"
          wallet={dialog.wallet}
          onSaved={() => closeAnd(data.refresh, dialog.wallet ? t('wallets.updated') : t('wallets.added'))}
          onClose={onClose}
        />
      )}
      {dialog?.type === 'transfer' && (
        <TransferDialog
          key="transfer"
          wallets={data.active}
          onSaved={() => closeAnd(data.showNewTransfer, t('wallets.transfer.done'))}
          onClose={onClose}
        />
      )}
      {dialog?.type === 'delete' && (
        <DeleteWalletDialog
          key="delete-wallet"
          wallet={dialog.wallet}
          onDeleted={() => closeAnd(data.refresh, t('wallets.deleted'))}
          onClose={onClose}
        />
      )}
      {dialog?.type === 'deleteTransfer' && (
        <DeleteTransferDialog
          key="delete-transfer"
          transfer={dialog.transfer}
          onDeleted={() => closeAnd(data.showTransferDeleted, t('wallets.transfer.deleted'))}
          onClose={onClose}
        />
      )}
    </AnimatePresence>
  );
}
