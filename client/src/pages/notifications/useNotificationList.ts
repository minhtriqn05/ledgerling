import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { deleteNotification, markAllRead } from '../../api/notifications.ts';
import type { Notification } from '../../api/types.ts';
import { useOpenNotification } from '../../components/Notifications/useOpenNotification.ts';
import { useToast } from '../../context/ToastContext.tsx';
import { showAllRead, showDeleted } from '../../data/notifications.ts';
import { notificationsOn } from '../../data/queries.ts';
import { usePagedAnswer } from '../../data/usePagedAnswer.ts';
import { useUnread } from '../../data/useUnread.ts';
import { useQuickChange } from '../../hooks/useQuickChange.ts';

// One page of the notifications, all of them or only the unread ones, and what the Notifications page can do with them.
// unread is the number on the bell, which goes along with every change made here.
export function useNotificationList() {
  const { t } = useTranslation();
  const toast = useToast();
  const quickChange = useQuickChange();
  const unread = useUnread();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const list = usePagedAnswer((page) => notificationsOn(page, filter === 'unread'));
  const open = useOpenNotification();

  function changeFilter(value: 'all' | 'unread') {
    setFilter(value);
    list.setPage(1);
  }

  async function markAll() {
    if (await quickChange(showAllRead, markAllRead)) toast.success(t('notifications.allRead'));
  }

  async function remove(notification: Notification) {
    const deleted = await quickChange(
      () => showDeleted(notification),
      () => deleteNotification(notification._id)
    );
    if (deleted) toast.success(t('notifications.deleted'));
  }

  return { list, unread, filter, changeFilter, open, markAll, remove };
}
