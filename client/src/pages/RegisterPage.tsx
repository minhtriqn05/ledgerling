import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.tsx';
import type { NewCode } from '../context/useSignIn.ts';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';
import { useRequest } from '../hooks/useRequest.ts';
import { MIN_PASSWORD, isValidEmail } from '../utils/validators.ts';
import TextField from '../components/TextField/TextField.tsx';
import AuthForm from './auth/AuthForm.tsx';
import EmailField from './auth/EmailField.tsx';
import KeepCode from './auth/KeepCode.tsx';
import NewPasswordField from './auth/NewPasswordField.tsx';

export default function RegisterPage() {
  const { t } = useTranslation();
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [next, setNext] = useState<NewCode | null>(null);
  const request = useRequest({ leaves: true });
  const problems = {
    name: name.trim() ? '' : t('auth.enterName'),
    email: isValidEmail(email) ? '' : t('auth.enterValidEmail'),
    password: password.length < MIN_PASSWORD ? t('auth.passwordShort') : '',
  };
  useDocumentTitle(t('auth.createAccount'));

  if (next) return <KeepCode code={next} />;

  return (
    <AuthForm
      title={t('auth.createYourAccount')}
      request={request}
      refusals={{ EMAIL_TAKEN: 'email', EMAIL_INVALID: 'email' }}
      problems={problems}
      submitLabel={t('auth.createAccount')}
      busyLabel={t('auth.creatingAccount')}
      onSubmit={() => request.run(async () => setNext(await register(name.trim(), email.trim(), password)))}
      links={[{ to: '/login', label: t('auth.haveAccount') }]}
    >
      <TextField
        name="name"
        label={t('common.name')}
        placeholder={t('auth.namePlaceholder')}
        autoComplete="name"
        maxLength={50}
        required
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <EmailField value={email} onChange={setEmail} />
      <NewPasswordField label={t('auth.password')} value={password} onChange={setPassword} />
    </AuthForm>
  );
}
