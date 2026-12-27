import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Preferences } from '../../api/types.ts';
import { updatePreferences } from '../../api/users.ts';
import { getErrorMessage } from '../../api/client.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import Card, { CardHeader } from '../../components/Card/Card.tsx';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.tsx';
import styles from './Settings.module.css';

// The first day of the week (the calendar in Reports uses it). It moves at once and is saved on the account;
// if the account cannot be reached, it moves back.
export default function PreferencesSection() {
  const { t } = useTranslation();
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const [pending, setPending] = useState<Preferences['weekStartsOn'] | null>(null);
  const saved = user?.preferences?.weekStartsOn === 'sunday' ? 'sunday' : 'monday';

  async function choose(value: Preferences['weekStartsOn']) {
    // One change at a time: the answer to the first request must not hide the second choice
    if (pending || value === saved) return;
    setPending(value);
    try {
      updateUser(await updatePreferences({ weekStartsOn: value }));
      toast.success(t('settings.preferences.saved'));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
    setPending(null);
  }

  return (
    <Card>
      <CardHeader title={t('settings.preferences.title')} subtitle={t('settings.preferences.text')} />
      <div className={styles.group}>
        <span className={styles.label}>{t('settings.preferences.weekStartsOn')}</span>
        <SegmentedControl
          label={t('settings.preferences.weekStartsOn')}
          value={pending ?? saved}
          onChange={choose}
          options={[
            { value: 'monday', label: t('settings.preferences.monday') },
            { value: 'sunday', label: t('settings.preferences.sunday') },
          ]}
        />
        <p className={styles.hint}>{t('settings.preferences.weekHint')}</p>
      </div>
    </Card>
  );
}
