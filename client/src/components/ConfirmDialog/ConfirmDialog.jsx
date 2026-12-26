import { useTranslation } from 'react-i18next';
import { useSave } from '../../hooks/useSave.js';
import Button from '../Button/Button.jsx';
import DialogActions from '../Dialog/DialogActions.jsx';
import Modal from '../Modal/Modal.jsx';
import styles from './ConfirmDialog.module.css';

// "Are you sure?" before something is deleted, or changed for somebody else.
// - name and details: what it is about, in a soft box. text: what happens next.
// - action() sends the request; onDone(answer) runs after the API said OK, and closes the dialog. show() is optional: it shows
//   the change at once and returns what takes it back (hooks/useSave.js).
// - label and busyLabel: the words of the button ("Delete", "Deleting…" when left out).
// Without an action it only says why something cannot be done, and has one button to close it.
export default function ConfirmDialog({ title, name, details, text, tone = 'danger', label, busyLabel, action, show, onDone, onClose }) {
  const { t } = useTranslation();
  const { saving, away, save } = useSave(onDone);

  return (
    <Modal title={title} onClose={onClose} busy={saving} away={away}>
      {name && (
        <p className={styles.summary}>
          <strong>{name}</strong>
          <span>{details}</span>
        </p>
      )}
      <p className={styles.text}>{text}</p>

      <DialogActions>
        {/* data-autofocus: keyboard users land on the safe choice (see Dialog) */}
        <Button variant="secondary" onClick={onClose} disabled={saving} data-autofocus>
          {action ? t('common.cancel') : t('common.close')}
        </Button>
        {action && (
          <Button needsNetwork variant={tone} onClick={() => save(action, show)} disabled={saving}>
            {saving ? (busyLabel ?? t('common.deleting')) : (label ?? t('common.delete'))}
          </Button>
        )}
      </DialogActions>
    </Modal>
  );
}
