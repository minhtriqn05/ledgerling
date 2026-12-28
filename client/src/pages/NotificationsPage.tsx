import { useTranslation } from 'react-i18next';
import Page from '../components/Page/Page.tsx';
import PageHeader from '../components/PageHeader/PageHeader.tsx';
import NotificationList from './notifications/NotificationList.tsx';
import { useNotificationList } from './notifications/useNotificationList.ts';

// All notifications, 10 per page. The switches for each kind of them are in Settings.
export default function NotificationsPage() {
  const { t } = useTranslation();
  const data = useNotificationList();
  const { loading, error } = data.list;
  const head = (
    <PageHeader
      object="bell"
      title={t('nav.notifications')}
      subtitle={!loading && !error ? t(data.unread > 0 ? 'notifications.unreadCount' : 'notifications.allSeen', { count: data.unread }) : undefined}
      subtitleReserve={loading ? t('notifications.unreadCount', { count: 10 }) : undefined}
    />
  );

  return (
    <Page head={head}>
      <NotificationList data={data} />
    </Page>
  );
}
