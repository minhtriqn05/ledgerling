import { useTranslation } from 'react-i18next';
import { deleteWallet } from '../../api/wallets.js';
import { formatVnd } from '../../utils/format.js';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog.jsx';

// "Are you sure?" step before a wallet is deleted. onDeleted(wallet) runs after the API said OK.
// A wallet with a history is refused by the API (409): the toast says to archive it instead.
export default function DeleteWalletDialog({ wallet, onDeleted, onClose }) {
  const { t } = useTranslation();
  return (
    <ConfirmDialog
      title={t('wallets.deleteQuestion')}
      name={wallet.name}
      details={formatVnd(wallet.balance)}
      text={t('wallets.deleteText')}
      action={() => deleteWallet(wallet._id)}
      onDone={() => onDeleted(wallet)}
      onClose={onClose}
    />
  );
}
