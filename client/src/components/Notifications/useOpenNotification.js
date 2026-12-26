import { useNavigate } from 'react-router-dom';
import { markRead } from '../../api/notifications.js';
import { showRead } from '../../data/notifications.js';

// Gives the function that opens a notification: it is read then, and the page goes to what it is about
export function useOpenNotification() {
  const navigate = useNavigate();

  return function open({ _id, read, link }) {
    if (!read) {
      const takeBack = showRead(_id);
      // Somebody who follows the link does not need a message about it: it is simply unread again
      markRead(_id).catch(takeBack);
    }
    if (link) navigate(link);
  };
}
