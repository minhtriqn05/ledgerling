import { useTranslation } from 'react-i18next';
import { setUserStatus } from '../../api/admin.js';
import { patch } from '../../data/patch.js';
import { nextStatus } from '../../utils/admin.js';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog.jsx';

// "Are you sure?" step before an account is disabled (or enabled again). onChanged(user, status) runs after the API said OK.
export default function UserStatusDialog({ user, onChanged, onClose }) {
  const { t } = useTranslation();
  const status = nextStatus(user);
  const disabling = status === 'disabled';
  const showStatus = () =>
    patch(['admin', 'users'], (page) => ({
      ...page,
      users: page.users.map((other) => (other._id === user._id ? { ...other, status } : other)),
    }));

  return (
    <ConfirmDialog
      title={t(disabling ? 'admin.dialog.disableTitle' : 'admin.dialog.enableTitle')}
      name={user.name}
      details={user.email}
      text={t(disabling ? 'admin.dialog.disableText' : 'admin.dialog.enableText', { name: user.name })}
      tone={disabling ? 'danger' : 'primary'}
      label={t(disabling ? 'admin.users.disable' : 'admin.users.enable')}
      busyLabel={t(disabling ? 'admin.dialog.disabling' : 'admin.dialog.enabling')}
      action={() => setUserStatus(user._id, status)}
      show={showStatus}
      onDone={() => onChanged(user, status)}
      onClose={onClose}
    />
  );
}
