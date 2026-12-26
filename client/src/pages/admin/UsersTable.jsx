import { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../context/ToastContext.jsx';
import Card, { CardHeader } from '../../components/Card/Card.jsx';
import TextField from '../../components/TextField/TextField.jsx';
import UserList from './UserList.jsx';
import UserStatusDialog from './UserStatusDialog.jsx';
import { useUsers } from './useUsers.js';
import styles from './UsersTable.module.css';

// The accounts of the site: a search box, a table (cards on a phone), a pager, and Disable / Enable with a confirm dialog.
// A normal user is never shown this component (AdminRoute), and the API refuses them anyway.
export default function UsersTable() {
  const { t } = useTranslation();
  const toast = useToast();
  const users = useUsers();
  const [target, setTarget] = useState(null); // the user whose Disable / Enable dialog is open

  function handleChanged(user, status) {
    toast.success(t(status === 'disabled' ? 'admin.dialog.disabled' : 'admin.dialog.enabled', { name: user.name }));
    setTarget(null);
    users.reload();
  }

  return (
    <Card>
      <CardHeader icon="user" tone="periwinkle" title={t('admin.users.title')} />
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
      <UserList users={users} onChangeStatus={setTarget} />

      <AnimatePresence>
        {target && <UserStatusDialog key="status" user={target} onChanged={handleChanged} onClose={() => setTarget(null)} />}
      </AnimatePresence>
    </Card>
  );
}
