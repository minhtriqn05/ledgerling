import { useTranslation } from 'react-i18next';
import type { Transfer } from '../../api/types.ts';
import { deleteTransfer } from '../../api/wallets.ts';
import { formatVnd } from '../../utils/format.ts';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog.tsx';

interface DeleteTransferDialogProps {
  transfer: Transfer;
  show: () => () => void;
  onDeleted: () => void;
  onClose: () => void;
}

// "Are you sure?" step before a transfer is deleted: the money goes back. show() takes it out of the list at once (see
// ConfirmDialog); onDeleted() runs after the API said OK.
export default function DeleteTransferDialog({ transfer, show, onDeleted, onClose }: DeleteTransferDialogProps) {
  const { t } = useTranslation();
  return (
    <ConfirmDialog
      title={t('wallets.transfer.deleteQuestion')}
      name={`${transfer.from.name} → ${transfer.to.name}`}
      details={formatVnd(transfer.amount)}
      text={t('wallets.transfer.deleteText', { from: transfer.from.name })}
      action={() => deleteTransfer(transfer._id)}
      show={show}
      onDone={onDeleted}
      onClose={onClose}
    />
  );
}
