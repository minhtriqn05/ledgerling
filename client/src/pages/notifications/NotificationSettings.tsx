import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { updateNotificationSettings } from '../../api/notifications.ts';
import { getErrorMessage } from '../../api/client.ts';
import type { Preferences } from '../../api/types.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import Card, { CardHeader } from '../../components/Card/Card.tsx';
import Icon from '../../components/Icon.tsx';
import Switch from '../../components/Switch/Switch.tsx';
import { NOTIFICATION_SWITCHES } from '../../utils/notifications.ts';
import styles from './NotificationSettings.module.css';

type Kind = keyof Preferences['notifications'];

// One switch per kind of notification. A kind that is off is never created by the server.
// A switch saves as soon as it is clicked and moves at once; if the server refuses, it moves back.
export default function NotificationSettings() {
  const { t } = useTranslation();
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const id = useId();
  // Switches that were clicked and are being saved: { budget: false }
  const [pending, setPending] = useState<Partial<Preferences['notifications']>>({});

  // An account without the field counts as all on
  const isOn = (key: Kind) => pending[key] ?? user?.preferences?.notifications?.[key] !== false;

  function clearPending(key: Kind) {
    setPending((current) => {
      const rest = { ...current };
      delete rest[key];
      return rest;
    });
  }

  async function handleChange(key: Kind, checked: boolean) {
    setPending((current) => ({ ...current, [key]: checked }));
    try {
      updateUser(await updateNotificationSettings({ [key]: checked }));
      toast.success(t('notifications.settingsSaved'));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
    clearPending(key);
  }

  return (
    <Card>
      <CardHeader title={t('notifications.settingsTitle')} subtitle={t('notifications.settingsText')} />
      <ul className={styles.list}>
        {NOTIFICATION_SWITCHES.map(({ key, icon }) => (
          <li key={key}>
            <label className={styles.row}>
              <span className={styles.icon} aria-hidden="true">
                <Icon name={icon} size={18} />
              </span>
              <span id={`${id}${key}`} className={styles.text}>
                <span className={styles.label}>{t(`notifications.settings.${key}`)}</span>
                <span className={styles.hint}>{t(`notifications.settings.${key}Hint`)}</span>
              </span>
              <Switch checked={isOn(key)} aria-labelledby={`${id}${key}`} onChange={(checked) => handleChange(key, checked)} />
            </label>
          </li>
        ))}
      </ul>
    </Card>
  );
}
