import { useTranslation } from 'react-i18next';
import type { User } from '../../api/types.ts';
import { logoutAllDevices } from '../../api/users.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { useRequest } from '../../hooks/useRequest.ts';
import { useAppOutlet } from '../../components/AppLayout/appOutlet.ts';
import Avatar from '../../components/Avatar/Avatar.tsx';
import Button from '../../components/Button/Button.tsx';
import ControlList, { ControlRow } from '../../components/ControlList/ControlList.tsx';
import { SideSection } from '../../components/PageSection/PageSection.tsx';
import NameForm from './NameForm.tsx';

// "Log out of all other devices". The API raises the token version, which ends every session, and sends a new
// token for this device, so the person stays signed in here.
function LogoutOthers() {
  const { t } = useTranslation();
  const { renewSession } = useAuth();
  const toast = useToast();
  const { busy, run } = useRequest();

  async function logoutOthers() {
    renewSession(await logoutAllDevices());
    toast.success(t('settings.sessions.done'));
  }

  return (
    <Button needsNetwork variant="secondary" size="sm" onClick={() => run(logoutOthers, toast.error)} disabled={busy}>
      {busy ? t('settings.sessions.working') : t('settings.sessions.logoutOthers')}
    </Button>
  );
}

// Who somebody is here (the email is the login, so it cannot change), and how they get in. The shared demo account keeps its picture
// and has no password of its own.
export default function AccountPart({ user, onPassword, onCode }: { user: User; onPassword: () => void; onCode: () => void }) {
  const { t } = useTranslation();
  const { openAvatar } = useAppOutlet();
  return (
    <SideSection id="settings-account" title={t('settings.account')}>
      <ControlList>
        <ControlRow>
          <Avatar name={user.name} avatar={user.avatar} size="lg" />
          {!user.isDemo && (
            <Button variant="secondary" size="sm" onClick={openAvatar}>
              {t('avatar.change')}
            </Button>
          )}
        </ControlRow>
        <ControlRow wide="field" name={t('settings.profile.name')}>
          <NameForm user={user} />
        </ControlRow>
        {!user.isDemo && (
          <>
            <ControlRow name={t('settings.password.title')} text={t('settings.password.text')}>
              <Button needsNetwork variant="secondary" size="sm" onClick={onPassword}>
                {t('settings.password.submit')}
              </Button>
            </ControlRow>
            <ControlRow name={t('auth.code')} text={t('settings.recovery.text')}>
              <Button needsNetwork variant="secondary" size="sm" onClick={onCode}>
                {t('settings.recovery.make')}
              </Button>
            </ControlRow>
            <ControlRow name={t('settings.sessions.title')} text={t('settings.sessions.text')}>
              <LogoutOthers />
            </ControlRow>
          </>
        )}
      </ControlList>
    </SideSection>
  );
}
