import { useTranslation } from 'react-i18next';
import type { Notification } from '../../api/types.ts';
import Button from '../../components/Button/Button.tsx';
import Changing from '../../components/Changing/Changing.tsx';
import EmptyState from '../../components/EmptyState/EmptyState.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import { SideSection } from '../../components/PageSection/PageSection.tsx';
import Pager from '../../components/Pager/Pager.tsx';
import NotificationRow from './NotificationRow.tsx';
import OnThePhone from './OnThePhone.tsx';
import styles from './NotificationRow.module.css';
import type { useNotificationList } from './useNotificationList.ts';

type Data = ReturnType<typeof useNotificationList>;

function Rows({ items, data }: { items: Notification[]; data: Data }) {
  return (
    <ul className={styles.list}>
      {items.map((notification) => (
        <NotificationRow key={notification._id} notification={notification} onOpen={data.open} onDelete={data.remove} />
      ))}
    </ul>
  );
}

// The notifications in one of four states: loading, error, none, or one page of them, the unread ones first.
// data: what useNotificationList gives.
export default function NotificationList({ data }: { data: Data }) {
  const { t } = useTranslation();
  const { list, unread, markAll } = data;

  if (list.loading) return <LoadingState skeleton="rows" count={5} height="64px">{t('notifications.loading')}</LoadingState>;
  if (list.error) return <ErrorState message={list.error} onRetry={list.reload} />;

  // Neither loading nor failed: the page of them is there
  const { items, meta } = list.data!;
  if (items.length === 0) {
    return (
      <>
        <EmptyState object="bell" title={t('notifications.emptyTitle')} text={t('notifications.emptyText')} />
        <OnThePhone />
      </>
    );
  }
  const fresh = items.filter(({ read }) => !read);
  const seen = items.filter(({ read }) => read);
  // The number on the bell is another answer, which can come later than the list
  const hasNew = unread > 0 || fresh.length > 0;

  return (
    <Changing busy={list.changing} className={styles.parts}>
      {hasNew && (
        <SideSection
          title={t('notifications.new')}
          actions={
            <Button needsNetwork size="sm" variant="secondary" icon="check" onClick={markAll}>
              {t('notifications.markAllRead')}
            </Button>
          }
        >
          {fresh.length > 0 ? <Rows items={fresh} data={data} /> : <p>{t('notifications.newElsewhere')}</p>}
        </SideSection>
      )}
      <OnThePhone />
      {seen.length > 0 && (
        <SideSection title={t('notifications.earlier')}>
          <Rows items={seen} data={data} />
        </SideSection>
      )}
      <Pager meta={meta} onPage={list.setPage} countKey="notifications.count" />
    </Changing>
  );
}
