import { useTranslation } from 'react-i18next';
import type { Notification } from '../../api/types.ts';
import Icon from '../Icon.tsx';
import NotificationItem from './NotificationItem.tsx';
import styles from './NewestNotifications.module.css';

interface NewestNotificationsProps {
  items: Notification[] | null;
  error: string;
  onOpen: (notification: Notification) => void;
}

// The middle of the dropdown of the bell, in one of four states: error, loading, none, or the newest notifications.
export default function NewestNotifications({ items, error, onOpen }: NewestNotificationsProps) {
  const { t } = useTranslation();

  if (error) {
    return (
      <p className={styles.message} role="alert">
        {error}
      </p>
    );
  }
  if (items === null) return <p className={styles.message}>{t('notifications.loading')}</p>;
  if (items.length === 0) {
    return (
      <div className={styles.empty}>
        <span className={styles.emptyIcon} aria-hidden="true">
          <Icon name="bell" size={22} />
        </span>
        <p className={styles.emptyTitle}>{t('notifications.emptyTitle')}</p>
        <p className={styles.emptyText}>{t('notifications.emptyText')}</p>
      </div>
    );
  }
  return (
    <ul className={styles.list}>
      {items.map((notification) => (
        <NotificationItem key={notification._id} notification={notification} onOpen={onOpen} />
      ))}
    </ul>
  );
}
