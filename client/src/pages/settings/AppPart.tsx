import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { promptInstall, useInstallState } from '../../utils/installPrompt.ts';
import { useAppOutlet } from '../../components/AppLayout/appOutlet.ts';
import Button from '../../components/Button/Button.tsx';
import ControlList, { ControlRow } from '../../components/ControlList/ControlList.tsx';
import LegalLinks from '../../components/LegalLinks/LegalLinks.tsx';
import { SideSection } from '../../components/PageSection/PageSection.tsx';
import styles from './AppPart.module.css';

// "Install app": the button where the browser offers one, otherwise how to do it by hand
export function InstallRow() {
  const { t } = useTranslation();
  const state = useInstallState();
  const text = { ready: 'settings.install.text', manual: 'settings.install.manual', installed: 'settings.install.installed' }[state];
  return (
    <ControlRow name={t('settings.install.title')} text={t(text)}>
      {state === 'ready' && (
        <Button variant="secondary" size="sm" onClick={promptInstall}>
          {t('settings.install.button')}
        </Button>
      )}
    </ControlRow>
  );
}

// The app itself: on the home screen, how it is used, and what is said about it in public
export default function AppPart() {
  const { t } = useTranslation();
  const { openShortcuts, startTour } = useAppOutlet();
  const navigate = useNavigate();
  return (
    <SideSection id="settings-app" title={t('settings.app.title')}>
      <ControlList>
        <InstallRow />
        <ControlRow name={t('settings.app.tour')} text={t('settings.app.tourText')}>
          <Button variant="secondary" size="sm" onClick={startTour}>
            {t('settings.app.show')}
          </Button>
        </ControlRow>
        <ControlRow name={t('shortcuts.title')} text={t('settings.app.shortcutsText')}>
          <Button variant="secondary" size="sm" onClick={openShortcuts}>
            {t('settings.app.show')}
          </Button>
        </ControlRow>
        <ControlRow name={t('settings.app.welcome')} text={t('settings.app.welcomeText')}>
          <Button variant="secondary" size="sm" onClick={() => navigate('/welcome')}>
            {t('settings.app.show')}
          </Button>
        </ControlRow>
      </ControlList>
      <LegalLinks className={styles.legal} />
    </SideSection>
  );
}
