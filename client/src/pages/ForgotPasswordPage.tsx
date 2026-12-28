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

// A forgotten password: the code that was kept opens the account, and is replaced by a new one
export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const { resetWithCode } = useAuth();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [next, setNext] = useState<NewCode | null>(null);
  const request = useRequest({ leaves: true });
  const problems = {
    email: isValidEmail(email) ? '' : t('auth.enterValidEmail'),
    code: code.trim() ? '' : t('auth.enterCode'),
    password: password.length < MIN_PASSWORD ? t('auth.passwordShort') : '',
  };
  useDocumentTitle(t('auth.resetPassword'));
  if (next) return <KeepCode code={next} />;

  return (
    <AuthForm
      title={t('auth.resetPassword')}
      text={t('auth.resetText')}
      object="key"
      request={request}
      refusals={{ RECOVERY_FAILED: 'code' }}
      problems={problems}
      submitLabel={t('auth.resetAndLogIn')}
      busyLabel={t('auth.resetting')}
      onSubmit={() => request.run(async () => setNext(await resetWithCode(email.trim(), code, password)))}
      links={[{ to: '/login', label: t('auth.backToLogin') }]}
    >
      <EmailField value={email} onChange={setEmail} />
      <TextField
        name="code"
        label={t('auth.code')}
        placeholder="XXXX-XXXX-XXXX-XXXX"
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        required
        value={code}
        onChange={(event) => setCode(event.target.value)}
      />
      <NewPasswordField label={t('auth.newPassword')} value={password} onChange={setPassword} />
    </AuthForm>
  );
}
