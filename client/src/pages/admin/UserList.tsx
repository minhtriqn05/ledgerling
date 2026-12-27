import { useTranslation } from 'react-i18next';
import type { AdminUser } from '../../api/types.ts';
import Changing from '../../components/Changing/Changing.tsx';
import EmptyState from '../../components/EmptyState/EmptyState.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import SrOnly from '../../components/SrOnly/SrOnly.tsx';
import Pager from '../../components/Pager/Pager.tsx';
import UserRow from './UserRow.tsx';
import styles from './UsersTable.module.css';
import type { useUsers } from './useUsers.ts';

interface UserListProps {
  users: ReturnType<typeof useUsers>;
  onChangeStatus: (user: AdminUser) => void;
}

// The accounts in one of four states: error, loading, none for this search, or the table with its pager.
// users: what useUsers gives. onChangeStatus(user) is called by Disable and Enable.
export default function UserList({ users, onChangeStatus }: UserListProps) {
  const { t } = useTranslation();
  const { data, changing, error, reload, q, setPage } = users;

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <LoadingState skeleton="rows" head count={5} height="48px">{t('admin.users.loading')}</LoadingState>;
  if (data.users.length === 0) {
    return <EmptyState art="lost" title={t('admin.users.emptyTitle')} text={t('admin.users.emptyText', { q })} />;
  }

  return (
    <>
      <Changing busy={changing} className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">{t('admin.users.columns.name')}</th>
              <th scope="col">{t('admin.users.columns.email')}</th>
              <th scope="col">{t('admin.users.columns.role')}</th>
              <th scope="col">{t('admin.users.columns.status')}</th>
              <th scope="col">{t('admin.users.columns.joined')}</th>
              <th scope="col" className={styles.number}>
                {t('admin.users.columns.transactions')}
              </th>
              <th scope="col">
                <SrOnly>{t('admin.users.columns.actions')}</SrOnly>
              </th>
            </tr>
          </thead>
          <tbody>
            {data.users.map((user) => (
              <UserRow key={user._id} user={user} onChangeStatus={() => onChangeStatus(user)} />
            ))}
          </tbody>
        </table>
      </Changing>
      <Pager meta={data.meta} onPage={setPage} countKey="admin.users.count" />
    </>
  );
}
