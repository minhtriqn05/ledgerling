import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useRequest } from '../hooks/useRequest.js';
import { isValidEmail } from '../utils/validators.js';
import TextField from '../components/TextField/TextField.jsx';
import AuthForm from './auth/AuthForm.jsx';
import EmailField from './auth/EmailField.jsx';

export default function RegisterPage() {
  const { t } = useTranslation();
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, setError, run } = useRequest({ leaves: true });
  useDocumentTitle(t('auth.createAccount'));

  function handleSubmit() {
    // Basic checks first; the server validates again.
    if (!name.trim()) return setError(t('auth.enterName'));
    if (!isValidEmail(email)) return setError(t('auth.enterValidEmail'));
    if (password.length < 6) return setError(t('auth.passwordShort'));

    // The API signs the new user in right away, so AuthLayout moves us to the Dashboard.
    run(() => register(name.trim(), email.trim(), password));
  }

  return (
    <AuthForm
      title={t('auth.createYourAccount')}
      subtitle={t('auth.registerSubtitle')}
      busy={busy}
      error={error}
      submitLabel={t('auth.createAccount')}
      busyLabel={t('auth.creatingAccount')}
      onSubmit={handleSubmit}
      otherPage={{ question: t('auth.haveAccount'), to: '/login', label: t('auth.logIn') }}
    >
      <TextField
        label={t('common.name')}
        icon="user"
        autoComplete="name"
        maxLength={50}
        required
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <EmailField value={email} onChange={setEmail} />
      <TextField
        label={t('auth.password')}
        icon="lock"
        type="password"
        autoComplete="new-password"
        minLength={6}
        maxLength={72}
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
    </AuthForm>
  );
}
