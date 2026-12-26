import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Notification } from '../../api/types.ts';
import { useUnread } from '../../data/useUnread.ts';
import { useOfflineLock } from '../../hooks/useOnline.ts';
import Icon from '../Icon.tsx';
import Popover from '../Popover/Popover.tsx';
import NewestNotifications from './NewestNotifications.tsx';
import { useNewestNotifications } from './useNewestNotifications.ts';
import { useOpenNotification } from './useOpenNotification.ts';
import styles from './NotificationBell.module.css';

const BADGE_MAX = 99;

function Badge({ unread }: { unread: number }) {
  return (
    <span className={styles.badge} aria-hidden="true">
      {unread > BADGE_MAX ? `${BADGE_MAX}+` : unread}
    </span>
  );
}

// The bell in the navigation: a badge with the unread number, and a dropdown with the newest notifications.
// Opening the dropdown loads them (which also makes the weekly summary when it is due); clicking one marks it
// as read and goes to its link.
export default function NotificationBell() {
  const { t } = useTranslation();
  const { locked, note } = useOfflineLock();
  const navigate = useNavigate();
  const unread = useUnread();
  const [open, setOpen] = useState(false);
  const { items, error, markAll } = useNewestNotifications(open);
  const openNotification = useOpenNotification();
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  function handleOpen(notification: Notification) {
    setOpen(false);
    openNotification(notification);
  }

  function goToPage() {
    setOpen(false);
    navigate('/notifications');
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={`${styles.bell} ${open ? styles.bellOpen : ''}`}
        aria-label={unread > 0 ? t('notifications.bellUnread', { count: unread }) : t('notifications.title')}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((isOpen) => !isOpen)}
      >
        <Icon name="bell" />
        {unread > 0 && <Badge unread={unread} />}
      </button>

      <Popover open={open} anchorRef={buttonRef} onClose={() => setOpen(false)} className={styles.panel} role="dialog" aria-label={t('notifications.title')}>
        <div className={styles.header}>
          <h2 className={styles.heading}>{t('notifications.title')}</h2>
          <button type="button" className={styles.markAll} disabled={unread === 0 || locked} title={note} onClick={markAll}>
            {t('notifications.markAllRead')}
          </button>
        </div>
        <div className={styles.body}>
          <NewestNotifications items={items} error={error} onOpen={handleOpen} />
        </div>
        <button type="button" className={styles.viewAll} onClick={goToPage}>
          {t('notifications.viewAll')}
        </button>
      </Popover>
    </>
  );
}
