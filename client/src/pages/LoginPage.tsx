import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.tsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';
import { useRequest } from '../hooks/useRequest.ts';
import { isValidEmail } from '../utils/validators.ts';
import TextField from '../components/TextField/TextField.tsx';
import AuthForm from './auth/AuthForm.tsx';
import EmailField from './auth/EmailField.tsx';

export default function LoginPage() {
  const { t } = useTranslation();
  const { login, loginAsDemo } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const request = useRequest({ leaves: true });
  const demo = useRequest({ leaves: true });
  const problems = {
    email: isValidEmail(email) ? '' : t('auth.enterValidEmail'),
    password: password ? '' : t('auth.enterPassword'),
  };
  useDocumentTitle(t('auth.logIn'));

  function handleSubmit() {
    // On success AuthContext stores the user and AuthLayout moves us to the Dashboard
    // (or to the page we were sent away from), so nothing else to do here.
    request.run(() => login(email.trim(), password));
  }

  return (
    <AuthForm
      title={t('auth.welcomeBack')}
      subtitle={t('auth.loginSubtitle')}
      request={request}
      refusals={{ INVALID_CREDENTIALS: 'password' }}
      problems={problems}
      submitLabel={t('auth.logIn')}
      busyLabel={t('auth.loggingIn')}
      onSubmit={handleSubmit}
      demo={{ label: t('auth.tryDemo'), request: demo, onStart: () => demo.run(loginAsDemo) }}
      otherPage={{ question: t('auth.newHere'), to: '/register', label: t('auth.createAnAccount') }}
    >
      <EmailField value={email} onChange={setEmail} />
      <TextField
        name="password"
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
