import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useRequest } from '../hooks/useRequest.js';
import { isValidEmail } from '../utils/validators.js';
import TextField from '../components/TextField/TextField.jsx';
import AuthForm from './auth/AuthForm.jsx';
import EmailField from './auth/EmailField.jsx';

export default function LoginPage() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, setError, run } = useRequest({ leaves: true });
  useDocumentTitle(t('auth.logIn'));

  function handleSubmit() {
    // Basic checks first; the server validates again.
    if (!isValidEmail(email)) return setError(t('auth.enterValidEmail'));
    if (!password) return setError(t('auth.enterPassword'));

    // On success AuthContext stores the user and AuthLayout moves us to the Dashboard
    // (or to the page we were sent away from), so nothing else to do here.
    run(() => login(email.trim(), password));
  }

  return (
    <AuthForm
      title={t('auth.welcomeBack')}
      subtitle={t('auth.loginSubtitle')}
      busy={busy}
      error={error}
      submitLabel={t('auth.logIn')}
      busyLabel={t('auth.loggingIn')}
      onSubmit={handleSubmit}
      otherPage={{ question: t('auth.newHere'), to: '/register', label: t('auth.createAnAccount') }}
    >
      <EmailField value={email} onChange={setEmail} />
      <TextField
        label={t('auth.password')}
        icon="lock"
        type="password"
        autoComplete="current-password"
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
    </AuthForm>
  );
}
