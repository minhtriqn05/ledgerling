import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { User } from '../../api/types.ts';
import { updateProfile } from '../../api/users.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { useUnsavedChanges } from '../../context/UnsavedChangesContext.tsx';
import { useRequest } from '../../hooks/useRequest.ts';
import Button from '../../components/Button/Button.tsx';
import Form from '../../components/Form/Form.tsx';
import TextField from '../../components/TextField/TextField.tsx';
import styles from './NameForm.module.css';

// The name, with a button to save it as soon as it is another one. It shows in the menu as soon as it is saved.
export default function NameForm({ user }: { user: User }) {
  const { t } = useTranslation();
  const { updateUser } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user.name);
  const { busy, run } = useRequest();
  const trimmed = name.trim();
  const changed = trimmed !== user.name;
  useUnsavedChanges(changed);

  function handleSubmit() {
    if (!changed) return;
    void run(async () => {
      updateUser(await updateProfile(trimmed));
      setName(trimmed);
      toast.success(t('settings.profile.saved'));
    }, toast.error);
  }

  return (
    <Form className={styles.form} problems={{ name: trimmed ? '' : t('auth.enterName') }} onSubmit={handleSubmit}>
      <TextField
        hideLabel
        name="name"
        label={t('settings.profile.name')}
        autoComplete="name"
        maxLength={50}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      {changed && (
        <Button needsNetwork type="submit" size="sm" disabled={busy}>
          {busy ? t('common.saving') : t('common.save')}
        </Button>
      )}
    </Form>
  );
}
