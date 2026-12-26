import { useTranslation } from 'react-i18next';
import { deleteWallet } from '../../api/wallets.js';
import { takeFrom } from '../../data/patch.js';
import { allWallets } from '../../data/queries.js';
import { formatVnd } from '../../utils/format.js';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog.jsx';
import { archiving } from './useWallets.js';

// Money that ever moved through the wallet
const FLOWS = ['income', 'expense', 'transfersIn', 'transfersOut', 'debtIn', 'debtOut', 'saved'];

// The step before a wallet is deleted. The API refuses that (409) for a wallet with a history, so there the dialog offers to
// archive it instead, and for one that is archived already it only says why it stays.
// onDeleted() and onArchived() run after the API said OK.
export default function DeleteWalletDialog({ wallet, onDeleted, onArchived, onClose }) {
  const { t } = useTranslation();
  const about = { name: wallet.name, details: formatVnd(wallet.balance), onClose };

  if (FLOWS.every((flow) => !wallet[flow])) {
    return (
      <ConfirmDialog
        {...about}
        title={t('wallets.deleteQuestion')}
        text={t('common.cannotUndo')}
        action={() => deleteWallet(wallet._id)}
        show={() => takeFrom(allWallets.key, wallet._id)}
        onDone={onDeleted}
      />
    );
  }

  if (wallet.archived) return <ConfirmDialog {...about} title={t('wallets.inUseTitle')} text={t('wallets.inUseArchived')} />;

  return (
    <ConfirmDialog
      {...about}
      {...archiving(wallet, true)}
      title={t('wallets.inUseTitle')}
      text={t('wallets.inUseText')}
      tone="primary"
      label={t('wallets.archive')}
      busyLabel={t('wallets.archiving')}
      onDone={onArchived}
    />
  );
}
