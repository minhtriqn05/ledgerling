import { useEffect, useState } from 'react';
import { getErrorMessage } from '../../api/axios.js';
import { getNotifications, markAllRead } from '../../api/notifications.js';
import { useNotifications } from '../../context/NotificationsContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

const DROPDOWN_SIZE = 8; // the dropdown shows the newest ones; the page shows all of them

// The notifications in the dropdown of the bell: { items, error, markAll }. They are loaded every time it opens, and the
// ones from the last time stay on screen until the answer is there. items is null until the first answer.
export function useNewestNotifications(open) {
  const { setUnread, refreshUnread } = useNotifications();
  const toast = useToast();
  const [state, setState] = useState({ items: null, error: '' });

  useEffect(() => {
    if (!open) return undefined;

    let cancelled = false; // StrictMode runs effects twice in dev; ignore the first run's answer
    getNotifications({ limit: DROPDOWN_SIZE })
      .then(({ items }) => {
        if (cancelled) return;
        setState({ items, error: '' });
        // Listing may have created the weekly summary, so the number on the bell can have changed
        refreshUnread();
      })
      .catch((err) => {
        if (!cancelled) setState({ items: null, error: getErrorMessage(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [open, refreshUnread]);

  async function markAll() {
    try {
      await markAllRead();
      setState((current) => ({ ...current, items: current.items?.map((n) => ({ ...n, read: true })) ?? null }));
      setUnread(0);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }

  return { ...state, markAll };
}
