import { useTranslation } from 'react-i18next';
import Button from '../Button/Button.jsx';
import DialogActions from '../Dialog/DialogActions.jsx';
import Modal from '../Modal/Modal.jsx';
import ModalBody from '../Modal/ModalBody.jsx';
import styles from './ShortcutsDialog.module.css';

// The list of keyboard shortcuts (opened with the ? key or the link in the footer).
// Keep it in step with the keys in components/AppLayout (AppLayout.jsx and useSharedDialogs.js).
const SHORTCUTS = [
  { keys: 'N', actionKey: 'shortcuts.quickAdd' },
  { keys: '/', actionKey: 'shortcuts.search' },
  { keys: '?', actionKey: 'shortcuts.help' },
  { keys: '[', actionKey: 'shortcuts.sidebar' },
  { keys: 'Ctrl K / ⌘ K', actionKey: 'shortcuts.palette' },
  { keys: 'Esc', actionKey: 'shortcuts.close' },
];

export default function ShortcutsDialog({ onClose }) {
  const { t } = useTranslation();

  return (
    <Modal title={t('shortcuts.title')} onClose={onClose}>
      <ModalBody>
        <dl className={styles.list}>
          {SHORTCUTS.map(({ keys, actionKey }) => (
            <div key={keys} className={styles.row}>
              <dt>
                <kbd className={styles.key}>{keys}</kbd>
              </dt>
              <dd>{t(actionKey)}</dd>
            </div>
          ))}
        </dl>
        <p className={styles.note}>{t('shortcuts.note')}</p>
      </ModalBody>
      <DialogActions>
        <Button variant="secondary" onClick={onClose} data-autofocus>
          {t('common.close')}
        </Button>
      </DialogActions>
    </Modal>
  );
}
