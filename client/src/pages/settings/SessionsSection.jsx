import { useTranslation } from 'react-i18next';
import { logoutAllDevices } from '../../api/users.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useRequest } from '../../hooks/useRequest.js';
import Button from '../../components/Button/Button.jsx';
import Card, { CardHeader } from '../../components/Card/Card.jsx';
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
      <CardHeader icon="shield" tone="mint" title={t('settings.sessions.title')} subtitle={t('settings.sessions.text')} />
      <div className={styles.actions}>
        <Button needsNetwork variant="secondary" icon="logout" onClick={() => run(logoutOthers, toast.error)} disabled={busy}>
          {busy ? t('settings.sessions.working') : t('settings.sessions.logoutOthers')}
        </Button>
      </div>
    </Card>
  );
}
