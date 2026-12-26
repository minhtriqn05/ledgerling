import { useTranslation } from 'react-i18next';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import ErrorState from '../../components/ErrorState/ErrorState.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import SrOnly from '../../components/SrOnly/SrOnly.jsx';
import Pager from '../../components/Pager/Pager.jsx';
import UserRow from './UserRow.jsx';
import styles from './UsersTable.module.css';

// The accounts in one of four states: error, loading, none for this search, or the table with its pager.
// users: what useUsers gives. onChangeStatus(user) is called by Disable and Enable.
export default function UserList({ users, onChangeStatus }) {
  const { t } = useTranslation();
  const { data, loading, error, reload, q, setPage } = users;

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <LoadingState skeleton="rows" count={5}>{t('admin.users.loading')}</LoadingState>;
  if (data.users.length === 0) {
    return <EmptyState icon="user" title={t('admin.users.emptyTitle')} text={t('admin.users.emptyText', { q })} />;
  }

  return (
    <>
      {/* The old rows stay (a little faded) while a new page or search is on its way */}
      <div className={`${styles.tableWrap} ${loading ? styles.busy : ''}`} aria-busy={loading}>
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
      </div>
      <Pager meta={data.meta} onPage={setPage} countKey="admin.users.count" />
    </>
  );
}
