import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.tsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';
import { useRequest } from '../hooks/useRequest.ts';
import { MIN_PASSWORD, isValidEmail } from '../utils/validators.ts';
import Hint from '../components/Form/Hint.tsx';
import TextField from '../components/TextField/TextField.tsx';
import AuthForm from './auth/AuthForm.tsx';
import EmailField from './auth/EmailField.tsx';

export default function RegisterPage() {
  const { t } = useTranslation();
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const request = useRequest({ leaves: true });
  const problems = {
    name: name.trim() ? '' : t('auth.enterName'),
    email: isValidEmail(email) ? '' : t('auth.enterValidEmail'),
    password: password.length < MIN_PASSWORD ? t('auth.passwordShort') : '',
  };
  useDocumentTitle(t('auth.createAccount'));

  function handleSubmit() {
    // The API signs the new user in right away, so AuthLayout moves us to the Dashboard.
    request.run(() => register(name.trim(), email.trim(), password));
  }

  return (
    <AuthForm
      title={t('auth.createYourAccount')}
      subtitle={t('auth.registerSubtitle')}
      request={request}
      refusals={{ EMAIL_TAKEN: 'email', EMAIL_INVALID: 'email' }}
      problems={problems}
      submitLabel={t('auth.createAccount')}
      busyLabel={t('auth.creatingAccount')}
      onSubmit={handleSubmit}
      otherPage={{ question: t('auth.haveAccount'), to: '/login', label: t('auth.logIn') }}
    >
      <TextField
        name="name"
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
        name="password"
        label={t('auth.password')}
        icon="lock"
        type="password"
        autoComplete="new-password"
        minLength={MIN_PASSWORD}
        maxLength={72}
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      >
        {password.length < MIN_PASSWORD && <Hint>{t('auth.passwordHint')}</Hint>}
      </TextField>
    </AuthForm>
  );
}
