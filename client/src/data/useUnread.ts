import { useLiveStatus } from '../context/SocketContext.tsx';
import { unreadCount } from './queries.ts';
import { useAnswer } from './useAnswer.ts';

// The live connection says when a notification came. Without it the API is asked every minute, while the tab is open.
export const ASK_EVERY_MS = 60 * 1000;

// The number on the bell
export function useUnread() {
  const live = useLiveStatus() === 'live';
  return useAnswer(unreadCount, { askEvery: live ? undefined : ASK_EVERY_MS }).data ?? 0;
}
