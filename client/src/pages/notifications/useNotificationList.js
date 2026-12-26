import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '../../api/axios.js';
import { deleteNotification, getNotifications, markAllRead } from '../../api/notifications.js';
import { useOpenNotification } from '../../components/Notifications/useOpenNotification.js';
import { useNotifications } from '../../context/NotificationsContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import { useLoad } from '../../hooks/useLoad.js';

const PAGE_SIZE = 10;

// One page of the notifications, all of them or only the unread ones, and what the Notifications page can do with them.
// unread is the number on the bell, which goes along with every change made here.
export function useNotificationList() {
  const { t } = useTranslation();
  const toast = useToast();
  const { unread, setUnread, refreshUnread } = useNotifications();
  const [filter, setFilter] = useState('all'); // 'all' | 'unread'
  const [page, setPage] = useState(1);
  const list = useLoad(async () => {
    const result = await getNotifications({ page, limit: PAGE_SIZE, unread: filter === 'unread' });
    // Listing may have made the weekly summary, so the number on the bell can have changed
    refreshUnread();
    return result;
  }, [page, filter]);

  // A new notification, or one read or deleted on another device
  useLiveRefresh('notifications', list.refresh);

  const open = useOpenNotification((notification) =>
    list.change((current) => ({
      ...current,
      items: current.items.map((item) => (item._id === notification._id ? { ...item, read: true } : item)),
    }))
  );

  function changeFilter(value) {
    setFilter(value);
    setPage(1);
  }

  async function markAll() {
    try {
      await markAllRead();
      setUnread(0);
      toast.success(t('notifications.allRead'));
      list.refresh();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }

  async function remove(notification) {
    try {
      await deleteNotification(notification._id);
      toast.success(t('notifications.deleted'));
      if (!notification.read) setUnread((count) => Math.max(0, count - 1));
      // The last row of a page: go back one page, which loads it
      if (list.data.items.length === 1 && page > 1) setPage(page - 1);
      else list.refresh();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }

  return { list, unread, filter, changeFilter, setPage, open, markAll, remove };
}
