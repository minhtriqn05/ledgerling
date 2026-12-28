import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { User } from '../../api/types.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { saveBackup, withBackup } from '../../data/backup.ts';
import { useDialogs } from '../../hooks/useDialogs.ts';
import { useRequest } from '../../hooks/useRequest.ts';
import { closeReminder, reminderFor } from '../../utils/reminders.ts';
import Button from '../../components/Button/Button.tsx';
import { lazyDialogs } from '../../components/Dialog/lazyDialogs.tsx';
import Icon from '../../components/Icon.tsx';
import IconButton from '../../components/IconButton/IconButton.tsx';
import styles from './AccountReminder.module.css';

const ReminderDialogs = lazyDialogs(() => import('./ReminderDialogs.tsx'));

// What each reminder asks for is done right here, and then the line goes by itself: the account says that it is done
function useReminder(user: User) {
  const { updateUser } = useAuth();
  const toast = useToast();
  const dialogs = useDialogs();
  const { busy, run } = useRequest();
  const [closed, setClosed] = useState(false);
  const reminder = closed ? null : reminderFor(user);

  function close() {
    if (reminder) closeReminder(user._id, reminder);
    setClosed(true);
  }
  const act = {
    code: () => dialogs.open('code'),
    backup: () => run(async () => updateUser(withBackup(user, await saveBackup())), toast.error),
  };
  return { reminder, act, busy, close, dialogs };
}

// One quiet line above the month, and never two at once
export default function AccountReminder({ user }: { user: User }) {
  const { t } = useTranslation();
  const { reminder, act, busy, close, dialogs } = useReminder(user);
  return (
    <>
      {reminder && (
        <aside className={styles.line} aria-label={t('dashboard.reminder.label')}>
          <Icon name={reminder === 'code' ? 'key' : 'download'} size={20} />
          <p>{t(`dashboard.reminder.${reminder}`)}</p>
          <Button needsNetwork variant="secondary" size="sm" disabled={busy} onClick={act[reminder]}>
            {t(`dashboard.reminder.${reminder}Action`)}
          </Button>
          <IconButton icon="x" label={t('dashboard.reminder.later')} onClick={close} />
        </aside>
      )}
      <ReminderDialogs dialogs={dialogs} />
    </>
  );
}
