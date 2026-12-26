import { useTranslation } from 'react-i18next';
import Card from '../../components/Card/Card.jsx';
import Changing from '../../components/Changing/Changing.jsx';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import ErrorState from '../../components/ErrorState/ErrorState.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import NotificationItem from '../../components/Notifications/NotificationItem.jsx';
import Pager from '../../components/Pager/Pager.jsx';
import styles from './NotificationList.module.css';

// The notifications of the chosen filter, in one of four states: loading, error, none, or the rows of one page.
// data: what useNotificationList gives.
export default function NotificationList({ data }) {
  const { t } = useTranslation();
  const { list, filter, open, remove } = data;

  if (list.loading) {
    return (
      <Card className={styles.listCard}>
        <LoadingState skeleton="rows" count={5} height="86px">
          {t('notifications.loading')}
        </LoadingState>
      </Card>
    );
  }
  if (list.error) return <ErrorState message={list.error} onRetry={list.reload} />;

  const { items, meta } = list.data;

  if (items.length === 0) {
    const onlyUnread = filter === 'unread';
    return (
      <EmptyState
        icon="bell"
        title={t(onlyUnread ? 'notifications.emptyUnreadTitle' : 'notifications.emptyTitle')}
        text={t(onlyUnread ? 'notifications.emptyUnreadText' : 'notifications.emptyText')}
      />
    );
  }

  return (
    <Changing busy={list.changing}>
      <Card className={styles.listCard}>
        <ul className={styles.list}>
          {items.map((notification) => (
            <NotificationItem key={notification._id} notification={notification} onOpen={open} onDelete={remove} />
          ))}
        </ul>
      </Card>
      <Pager meta={meta} onPage={list.setPage} countKey="notifications.count" />
    </Changing>
  );
}
