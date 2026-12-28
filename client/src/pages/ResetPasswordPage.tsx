import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.tsx';
import type { NewCode } from '../context/useSignIn.ts';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';
import { useRequest } from '../hooks/useRequest.ts';
import { MIN_PASSWORD } from '../utils/validators.ts';
import AuthForm from './auth/AuthForm.tsx';
import KeepCode from './auth/KeepCode.tsx';
import NewPasswordField from './auth/NewPasswordField.tsx';

// What a browser never sends to a server: the part of the address behind the #. It leaves the address at once, so it does not stay in
// the history of a computer that others use too.
function takeToken() {
  const token = window.location.hash.slice(1);
  if (token) window.history.replaceState(window.history.state, '', window.location.pathname);
  return token;
}

// The link an admin has made for somebody who can no longer log in (server/src/modules/auth/recoveryService.ts)
export default function ResetPasswordPage() {
  const { t } = useTranslation();
  const { resetWithLink } = useAuth();
  const [token] = useState(takeToken);
  const [password, setPassword] = useState('');
  const [next, setNext] = useState<NewCode | null>(null);
  const request = useRequest({ leaves: true });
  useDocumentTitle(t('auth.resetPassword'));
  if (next) return <KeepCode code={next} />;

  return (
    <AuthForm
      title={t('auth.resetPassword')}
      text={t('auth.linkText')}
      object="key"
      request={request}
      refusals={{}}
      problems={{ password: password.length < MIN_PASSWORD ? t('auth.passwordShort') : '' }}
      submitLabel={t('auth.resetAndLogIn')}
      busyLabel={t('auth.resetting')}
      onSubmit={() => request.run(async () => setNext(await resetWithLink(token, password)))}
      links={[
        { to: '/forgot-password', label: t('auth.haveCode') },
        { to: '/login', label: t('auth.backToLogin') },
      ]}
    >
      <NewPasswordField label={t('auth.newPassword')} value={password} onChange={setPassword} />
    </AuthForm>
  );
}
