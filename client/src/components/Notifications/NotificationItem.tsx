import { useTranslation } from 'react-i18next';
import type { Notification } from '../../api/types.ts';
import IconButton from '../IconButton/IconButton.tsx';
import IconTile from '../IconTile/IconTile.tsx';
import SrOnly from '../SrOnly/SrOnly.tsx';
import { formatAge, notificationText, styleOf } from '../../utils/notifications.ts';
import styles from './NotificationItem.module.css';

interface NotificationItemProps {
  notification: Notification;
  onOpen: (notification: Notification) => void;
  onDelete?: (notification: Notification) => void;
}

// One row of the bell dropdown and of the Notifications page: an icon tile in the color of its type, the title,
// the message, how long ago it came, and a dot while it is unread.
// onOpen(notification) is called when the row is clicked; onDelete (optional) adds a delete button next to it.
export default function NotificationItem({ notification, onOpen, onDelete }: NotificationItemProps) {
  const { t } = useTranslation();
  const { icon, tone } = styleOf(notification.type);
  const { title, message } = notificationText(notification, t);

  return (
    <li className={`${styles.item} ${notification.read ? '' : styles.unread}`}>
      <button type="button" className={styles.main} onClick={() => onOpen(notification)}>
        <IconTile icon={icon} tone={tone} />
        <span className={styles.text}>
          <span className={styles.title}>{title}</span>
          <span className={styles.message}>{message}</span>
          <time className={styles.time} dateTime={notification.createdAt}>
            {formatAge(notification.createdAt, t)}
          </time>
        </span>
        {!notification.read && (
          <>
            <span className={styles.dot} aria-hidden="true" />
            <SrOnly>{t('notifications.unread')}</SrOnly>
          </>
        )}
      </button>
      {onDelete && (
        <IconButton
          needsNetwork
          icon="trash"
          danger
          label={t('notifications.delete', { title })}
          onClick={() => onDelete(notification)}
        />
      )}
    </li>
  );
}
