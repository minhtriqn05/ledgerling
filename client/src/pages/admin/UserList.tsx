import { useTranslation } from 'react-i18next';
import type { AdminUser } from '../../api/types.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { formatDayMonth } from '../../utils/format.ts';
import { nearDay } from '../../utils/nearDay.ts';
import Avatar from '../../components/Avatar/Avatar.tsx';
import Changing from '../../components/Changing/Changing.tsx';
import EmptyState from '../../components/EmptyState/EmptyState.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import { SideSection } from '../../components/PageSection/PageSection.tsx';
import Pager from '../../components/Pager/Pager.tsx';
import TextField from '../../components/TextField/TextField.tsx';
import lineStyles from '../../components/TransactionLine/TransactionLine.module.css';
import styles from './UserList.module.css';
import { useUsers } from './useUsers.ts';

// One account: who it is, and the last day it was used. What is unusual about it stands before the address.
function UserLine({ user, onOpen }: { user: AdminUser; onOpen: () => void }) {
  const { t } = useTranslation();
  const { user: me } = useAuth();
  const about = [
    user._id === me!._id && t('admin.users.you'),
    user.role === 'admin' && t('admin.users.roles.admin'),
    user.status === 'disabled' && t('admin.users.statuses.disabled'),
    user.email,
  ];
  return (
    <li>
      <button type="button" className={lineStyles.line} aria-haspopup="dialog" data-off={user.status === 'disabled' || undefined} onClick={onOpen}>
        <Avatar name={user.name} avatar={user.avatar} size="md" />
        <span className={lineStyles.words}>
          <b>{user.name}</b>
          <small className={lineStyles.about}>{about.filter(Boolean).join(' · ')}</small>
        </span>
        {user.seenOn && (
          <time className={styles.time} dateTime={user.seenOn}>
            {nearDay(user.seenOn, t) ?? formatDayMonth(user.seenOn)}
          </time>
        )}
      </button>
    </li>
  );
}

function Users({ users, onOpen }: { users: ReturnType<typeof useUsers>; onOpen: (user: AdminUser) => void }) {
  const { t } = useTranslation();
  const { data, changing, error, reload, q, setPage } = users;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <LoadingState skeleton="rows" count={5} height="64px">{t('admin.users.loading')}</LoadingState>;
  if (data.users.length === 0) return <EmptyState object="search" title={t('admin.users.emptyTitle')} text={t('admin.users.emptyText', { q })} />;
  return (
    <>
      <Changing busy={changing}>
        <ul className={lineStyles.list}>
          {data.users.map((user) => (
            <UserLine key={user._id} user={user} onOpen={() => onOpen(user)} />
          ))}
        </ul>
      </Changing>
      <Pager meta={data.meta} onPage={setPage} countKey="admin.users.count" />
    </>
  );
}

// The accounts of the site with a search box, in one of four states: error, loading, none for this search, or one page of them.
// onOpen(user): one of them was pressed.
export default function UserList({ onOpen }: { onOpen: (user: AdminUser) => void }) {
  const { t } = useTranslation();
  const users = useUsers();
  return (
    <SideSection title={t('admin.users.title')} text={t('admin.users.pageText')}>
      <div className={styles.search}>
        <TextField
          hideLabel
          label={t('admin.users.search')}
          placeholder={t('admin.users.search')}
          icon="search"
          type="search"
          autoComplete="off"
          maxLength={100}
          value={users.searchInput}
          onChange={(event) => users.setSearchInput(event.target.value)}
        />
      </div>
      <Users users={users} onOpen={onOpen} />
    </SideSection>
  );
}
