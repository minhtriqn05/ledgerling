import { useEffect } from 'react';
import { useUnread } from '../../data/useUnread.ts';
import { showBadge } from '../../utils/appBadge.ts';

// The unread notifications on the icon of the installed app. After a logout this layout is gone, and so is the number.
export function useAppBadge() {
  const unread = useUnread();
  useEffect(() => showBadge(unread), [unread]);
  useEffect(() => () => showBadge(0), []);
}
