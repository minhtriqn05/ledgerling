import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { deleteAccount } from '../../api/users.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { useRequest } from '../../hooks/useRequest.ts';
import { emptyOutbox } from '../../outbox/outbox.ts';
import { DELETE_WORD } from '../../utils/validators.ts';
import Card, { CardHeader } from '../../components/Card/Card.tsx';
import TextField from '../../components/TextField/TextField.tsx';
import SettingsForm from './SettingsForm.tsx';
import styles from './Settings.module.css';

// Delete the account and all its data. The button stays off until the word DELETE is typed (exactly, in capitals)
// and a password is entered; the server checks the password. When it is done the person is logged out.
//
// A browser sees "a text field, then a password field" as a login form and fills in the saved email and password.
// new-password says this is not a login, so nothing saved is filled in; the form and the word field also ask for
// no autofill, and their own names keep the browser from matching them with a saved email or username.
// The data-* attributes do the same for the password manager extensions (1Password, LastPass, Bitwarden).
const NO_PASSWORD_MANAGER = { 'data-1p-ignore': 'true', 'data-lpignore': 'true', 'data-bwignore': 'true', 'data-form-type': 'other' };

export default function DangerSection() {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [word, setWord] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, run } = useRequest({ leaves: true });
  const ready = word === DELETE_WORD && password.length > 0;

  function handleSubmit() {
    if (!ready || busy) return;

    run(async () => {
      await deleteAccount(password);
      await emptyOutbox(); // nobody can send any more what waits here
      logout();
      navigate('/login', { replace: true });
      toast.success(t('settings.danger.deleted'));
    });
  }

  return (
    <Card className={styles.danger}>
      <CardHeader title={t('settings.danger.title')} />
      <p className={styles.text}>{t('settings.danger.text')}</p>
      <SettingsForm
        busy={busy}
        error={error}
        submitLabel={t('settings.danger.submit')}
        busyLabel={t('settings.danger.deleting')}
        tone="danger"
        icon="trash"
        canSubmit={ready}
        onSubmit={handleSubmit}
        autoComplete="off"
      >
        <TextField
          label={t('settings.danger.typeToConfirm', { word: DELETE_WORD })}
          name="delete-confirmation"
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          value={word}
          onChange={(event) => setWord(event.target.value)}
          {...NO_PASSWORD_MANAGER}
        />
        <TextField
          label={t('settings.danger.password')}
          icon="lock"
          type="password"
          name="delete-account-password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          {...NO_PASSWORD_MANAGER}
        />
      </SettingsForm>
    </Card>
  );
}
