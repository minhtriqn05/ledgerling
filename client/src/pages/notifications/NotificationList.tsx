import { useTranslation } from 'react-i18next';
import Card from '../../components/Card/Card.tsx';
import Changing from '../../components/Changing/Changing.tsx';
import EmptyState from '../../components/EmptyState/EmptyState.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import NotificationItem from '../../components/Notifications/NotificationItem.tsx';
import Pager from '../../components/Pager/Pager.tsx';
import styles from './NotificationList.module.css';
import type { useNotificationList } from './useNotificationList.ts';

// The notifications of the chosen filter, in one of four states: loading, error, none, or the rows of one page.
// data: what useNotificationList gives.
export default function NotificationList({ data }: { data: ReturnType<typeof useNotificationList> }) {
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

  // Neither loading nor failed: the page of them is there
  const { items, meta } = list.data!;

  if (items.length === 0) {
    const onlyUnread = filter === 'unread';
    return (
      <EmptyState
        art="rest"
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
