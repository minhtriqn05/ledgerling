import { useNavigate } from 'react-router-dom';
import { markRead } from '../../api/notifications.js';
import { useNotifications } from '../../context/NotificationsContext.jsx';

// Gives the function that opens a notification: it is read then, and the page goes to what it is about.
// onRead(notification) runs when it was not read before, for a list that has to show it as read.
export function useOpenNotification(onRead) {
  const navigate = useNavigate();
  const { setUnread, refreshUnread } = useNotifications();

  return function open(notification) {
    if (!notification.read) {
      onRead?.(notification);
      setUnread((count) => Math.max(0, count - 1));
      // It could not be saved: ask for the true number
      markRead(notification._id).catch(() => refreshUnread());
    }
    if (notification.link) navigate(notification.link);
  };
}
