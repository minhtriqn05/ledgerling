import { useLiveStatus } from '../context/SocketContext.jsx';
import { unreadCount } from './queries.js';
import { useAnswer } from './useAnswer.js';

// The live connection says when a notification came. Without it the API is asked every minute, while the tab is open.
export const ASK_EVERY_MS = 60 * 1000;

// The number on the bell
export function useUnread() {
  const live = useLiveStatus() === 'live';
  return useAnswer(unreadCount, { askEvery: live ? undefined : ASK_EVERY_MS }).data ?? 0;
}
