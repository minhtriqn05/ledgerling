import { useTranslation } from 'react-i18next';
import { logoutAllDevices } from '../../api/users.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { useRequest } from '../../hooks/useRequest.ts';
import Button from '../../components/Button/Button.tsx';
import Card, { CardHeader } from '../../components/Card/Card.tsx';
import styles from './Settings.module.css';

// "Log out of all other devices". The API raises the token version, which ends every session, and sends a new
// token for this device, so the person stays signed in here.
export default function SessionsSection() {
  const { t } = useTranslation();
  const { renewSession } = useAuth();
  const toast = useToast();
  const { busy, run } = useRequest();

  async function logoutOthers() {
    renewSession(await logoutAllDevices());
    toast.success(t('settings.sessions.done'));
  }

  return (
    <Card>
      <CardHeader title={t('settings.sessions.title')} subtitle={t('settings.sessions.text')} />
      <div className={styles.actions}>
        <Button needsNetwork variant="secondary" icon="logout" onClick={() => run(logoutOthers, toast.error)} disabled={busy}>
          {busy ? t('settings.sessions.working') : t('settings.sessions.logoutOthers')}
        </Button>
      </div>
    </Card>
  );
}
