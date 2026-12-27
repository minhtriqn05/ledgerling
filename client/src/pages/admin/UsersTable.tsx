import { useTranslation } from 'react-i18next';
import type { AdminUser } from '../../api/types.ts';
import { useDialogs } from '../../hooks/useDialogs.ts';
import Card from '../../components/Card/Card.tsx';
import OpenDialogs from '../../components/Dialog/OpenDialogs.tsx';
import TextField from '../../components/TextField/TextField.tsx';
import UserList from './UserList.tsx';
import UserStatusDialog from './UserStatusDialog.tsx';
import { useUsers } from './useUsers.ts';
import styles from './UsersTable.module.css';

// The accounts of the site: a search box, a table (cards on a phone), a pager, and Disable / Enable with a confirm dialog.
// A normal user is never shown this component (AdminRoute), and the API refuses them anyway.
export default function UsersTable() {
  const { t } = useTranslation();
  const users = useUsers();
  const dialogs = useDialogs();
  const { open } = dialogs;
  const doneMessage = ({ name }: AdminUser, status: AdminUser['status']) =>
    t(status === 'disabled' ? 'admin.dialog.disabled' : 'admin.dialog.enabled', { name });

  return (
    <Card>
      <div className={styles.search}>
        <TextField
          label={t('admin.users.search')}
          icon="search"
          type="search"
          autoComplete="off"
          maxLength={100}
          value={users.searchInput}
          onChange={(event) => users.setSearchInput(event.target.value)}
        />
      </div>
      <UserList users={users} onChangeStatus={(user) => open('status', { user })} />

      <OpenDialogs
        dialogs={dialogs}
        status={({ user }: { user: AdminUser }, close, done) => (
          <UserStatusDialog user={user} onChanged={(changed, status) => done(doneMessage(changed, status))} onClose={close} />
        )}
      />
    </Card>
  );
}
