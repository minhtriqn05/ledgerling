import { useTranslation } from 'react-i18next';
import { emptyOutbox, useOutbox } from '../../outbox/outbox.ts';
import { isUnsent } from '../../outbox/queue.ts';
import Button from '../Button/Button.tsx';
import DialogActions from '../Dialog/DialogActions.tsx';
import Modal from '../Modal/Modal.tsx';

// Before a log out while the API has not everything yet: what waits can stay on this device for the next login of the same person, or go
export default function LogoutDialog({ onLogout, onClose }: { onLogout: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  const count = useOutbox().filter(isUnsent).length;

  async function throwAway() {
    await emptyOutbox();
    onLogout();
  }

  return (
    <Modal title={t('outbox.logoutTitle')} onClose={onClose}>
      <p>{count > 0 ? t('outbox.logoutText', { count }) : t('outbox.logoutSent')}</p>
      <DialogActions>
        {count > 0 && (
          <Button variant="danger" onClick={() => void throwAway()}>
            {t('outbox.logoutDiscard')}
          </Button>
        )}
        <Button variant="secondary" onClick={onClose}>
          {t('outbox.stay')}
        </Button>
        <Button onClick={onLogout} data-autofocus>
          {count > 0 ? t('outbox.logoutKeep') : t('nav.logout')}
        </Button>
      </DialogActions>
    </Modal>
  );
}
