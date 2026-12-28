import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Button from '../../components/Button/Button.tsx';
import { SideSection } from '../../components/PageSection/PageSection.tsx';
import PushNote from '../../components/Push/PushNote.tsx';
import PushPreview from '../../components/Push/PushPreview.tsx';
import { usePush } from '../../hooks/usePush.ts';
import styles from './OnThePhone.module.css';

// Turns the notifications of this device on and off. Which kinds of them come is chosen in Settings.
export default function OnThePhone() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const push = usePush();
  const canTurnOn = push.state === 'off' || push.state === 'demo';

  return (
    <SideSection title={t('notifications.push.onThePhone')} text={t('notifications.push.onThePhoneText')}>
      <div className={styles.buttons}>
        {canTurnOn && <Button needsNetwork icon="bellRing" disabled={push.busy} onClick={push.turnOn}>{t('notifications.push.turnOn')}</Button>}
        <Button variant="secondary" onClick={() => navigate('/settings/notifications')}>{t('notifications.push.choose')}</Button>
        {push.state === 'on' && (
          <Button needsNetwork variant="secondary" disabled={push.busy} onClick={push.turnOff}>{t('notifications.push.turnOff')}</Button>
        )}
      </div>
      <PushNote state={push.state} />
      {push.example > 0 && <PushPreview key={push.example} count={push.example} onClose={push.closeExample} />}
    </SideSection>
  );
}
