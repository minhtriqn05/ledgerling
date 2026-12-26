import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { deleteNotification, markAllRead } from '../../api/notifications.js';
import { useOpenNotification } from '../../components/Notifications/useOpenNotification.js';
import { useToast } from '../../context/ToastContext.jsx';
import { showAllRead, showDeleted } from '../../data/notifications.js';
import { notificationsOn } from '../../data/queries.js';
import { usePagedAnswer } from '../../data/usePagedAnswer.js';
import { useUnread } from '../../data/useUnread.js';
import { useQuickChange } from '../../hooks/useQuickChange.js';

// One page of the notifications, all of them or only the unread ones, and what the Notifications page can do with them.
// unread is the number on the bell, which goes along with every change made here.
export function useNotificationList() {
  const { t } = useTranslation();
  const toast = useToast();
  const quickChange = useQuickChange();
  const unread = useUnread();
  const [filter, setFilter] = useState('all'); // 'all' | 'unread'
  const list = usePagedAnswer((page) => notificationsOn(page, filter === 'unread'));
  const open = useOpenNotification();

  function changeFilter(value) {
    setFilter(value);
    list.setPage(1);
  }

  async function markAll() {
    if (await quickChange(showAllRead, markAllRead)) toast.success(t('notifications.allRead'));
  }

  async function remove(notification) {
    const deleted = await quickChange(
      () => showDeleted(notification),
      () => deleteNotification(notification._id)
    );
    if (deleted) toast.success(t('notifications.deleted'));
  }

  return { list, unread, filter, changeFilter, open, markAll, remove };
}
