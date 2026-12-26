import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Button from '../components/Button/Button.jsx';
import Page from '../components/Page/Page.jsx';
import PageHeader from '../components/PageHeader/PageHeader.jsx';
import SegmentedControl from '../components/SegmentedControl/SegmentedControl.jsx';
import NotificationList from './notifications/NotificationList.jsx';
import { useNotificationList } from './notifications/useNotificationList.js';
import styles from './NotificationsPage.module.css';

// All notifications, 10 per page, with a filter for the unread ones. The switches for each kind of notification are
// in Settings (the button in the header opens them).
export default function NotificationsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const data = useNotificationList();
  const { loading, error } = data.list;

  return (
    <Page>
      <PageHeader
        icon="bell"
        title={t('nav.notifications')}
        subtitle={!loading && !error ? t('notifications.unreadCount', { count: data.unread }) : undefined}
        subtitleReserve={loading ? t('notifications.unreadCount', { count: 10 }) : undefined}
      >
        <Button variant="secondary" icon="settings" onClick={() => navigate('/settings/notifications')}>
          {t('notifications.settingsLink')}
        </Button>
        <Button needsNetwork variant="secondary" icon="check" onClick={data.markAll} disabled={data.unread === 0}>
          {t('notifications.markAllRead')}
        </Button>
      </PageHeader>

      <div className={styles.section}>
        <SegmentedControl
          label={t('notifications.filterLabel')}
          value={data.filter}
          onChange={data.changeFilter}
          options={[
            { value: 'all', label: t('notifications.filterAll') },
            { value: 'unread', label: t('notifications.filterUnread') },
          ]}
        />
        <NotificationList data={data} />
      </div>
    </Page>
  );
}
