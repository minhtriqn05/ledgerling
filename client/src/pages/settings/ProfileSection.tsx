import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { updateProfile } from '../../api/users.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { useUnsavedChanges } from '../../context/UnsavedChangesContext.tsx';
import { useRequest } from '../../hooks/useRequest.ts';
import Card, { CardHeader } from '../../components/Card/Card.tsx';
import TextField from '../../components/TextField/TextField.tsx';
import AvatarPicker from './AvatarPicker.tsx';
import SettingsForm from './SettingsForm.tsx';
import styles from './Settings.module.css';

// The avatar (AvatarPicker) and the name (the email is the login, so it cannot change). Without an avatar the menu shows
// the first letter of the name. The new name shows in the menu as soon as it is saved.
export default function ProfileSection() {
  const { t } = useTranslation();
  const { user, updateUser } = useAuth();
  const toast = useToast();
  // Settings is only for somebody who is signed in, so there is a user
  const [name, setName] = useState(user!.name);
  const { busy, error, run } = useRequest();
  const trimmed = name.trim();
  const changed = trimmed !== user!.name;
  useUnsavedChanges(changed);

  function handleSubmit() {
    run(async () => {
      updateUser(await updateProfile(trimmed));
      setName(trimmed);
      toast.success(t('settings.profile.saved'));
    });
  }

  return (
    <Card>
      <CardHeader title={t('settings.profile.title')} subtitle={t('settings.profile.text')} />
      <AvatarPicker />
      <SettingsForm
        busy={busy}
        error={error}
        problems={{ name: trimmed ? '' : t('auth.enterName') }}
        submitLabel={t('common.saveChanges')}
        busyLabel={t('common.saving')}
        canSubmit={changed}
        onSubmit={handleSubmit}
      >
        <TextField
          name="name"
          label={t('common.name')}
          icon="user"
          autoComplete="name"
          maxLength={50}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <TextField label={t('auth.email')} icon="mail" type="email" value={user!.email} readOnly>
          <p className={styles.hint}>{t('settings.profile.emailHint')}</p>
        </TextField>
      </SettingsForm>
    </Card>
  );
}
