import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext.tsx';
import Button from '../Button/Button.tsx';
import MessageDialog from '../MessageDialog/MessageDialog.tsx';

// The token stopped working while the app was open (it expired, or another device ended the session).
// The page stays behind the dialog. Every way out leads to the login page: endExpiredSession() removes the user,
// ProtectedRoute remembers this page in state.from, and AuthLayout comes back to it after the login.
export default function SessionExpiredDialog() {
  const { t } = useTranslation();
  const { endExpiredSession } = useAuth();

  return (
    <MessageDialog title={t('session.title')} text={t('session.text')} onClose={endExpiredSession}>
      <Button onClick={endExpiredSession} data-autofocus>
        {t('session.logInAgain')}
      </Button>
    </MessageDialog>
  );
}
