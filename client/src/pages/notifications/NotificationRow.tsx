import { useTranslation } from 'react-i18next';
import type { Notification } from '../../api/types.ts';
import { formatAge, notificationText, pictureOf } from '../../utils/notifications.ts';
import CategoryMark from '../../components/CategoryMark/CategoryMark.tsx';
import IconButton from '../../components/IconButton/IconButton.tsx';
import SrOnly from '../../components/SrOnly/SrOnly.tsx';
import lineStyles from '../../components/TransactionLine/TransactionLine.module.css';
import styles from './NotificationRow.module.css';

interface NotificationRowProps {
  notification: Notification;
  onOpen: (notification: Notification) => void;
  onDelete: (notification: Notification) => void;
}

// One notification: a picture for its kind, the title, the message and how long ago it came. A press reads it and goes to what it is
// about.
export default function NotificationRow({ notification, onOpen, onDelete }: NotificationRowProps) {
  const { t } = useTranslation();
  const { type, read, createdAt } = notification;
  const { title, message } = notificationText(notification, t);

  return (
    <li className={styles.row}>
      <button type="button" className={lineStyles.line} onClick={() => onOpen(notification)}>
        <CategoryMark category={{ name: '', icon: pictureOf(type) }} />
        <span className={lineStyles.words}>
          <b>{title}</b>
          <small className={lineStyles.about}>{message}</small>
          {!read && <SrOnly>{t('notifications.unread')}</SrOnly>}
        </span>
        <time className={styles.time} dateTime={createdAt}>
          {formatAge(createdAt, t)}
        </time>
      </button>
      <IconButton needsNetwork icon="trash" danger label={t('notifications.delete', { title })} onClick={() => onDelete(notification)} />
    </li>
  );
}
