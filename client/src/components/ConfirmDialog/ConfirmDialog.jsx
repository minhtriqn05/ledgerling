import { useTranslation } from 'react-i18next';
import { useSave } from '../../hooks/useSave.js';
import Button from '../Button/Button.jsx';
import DialogActions from '../Dialog/DialogActions.jsx';
import Modal from '../Modal/Modal.jsx';
import styles from './ConfirmDialog.module.css';

// "Are you sure?" before something is deleted, or changed for somebody else.
// - name and details: what it is about, in a soft box. text: what happens next.
// - action() sends the request; onDone(answer) runs after the API said OK, and closes the dialog.
// - label and busyLabel: the words of the button ("Delete", "Deleting…" when left out).
export default function ConfirmDialog({ title, name, details, text, tone = 'danger', label, busyLabel, action, onDone, onClose }) {
  const { t } = useTranslation();
  const { saving, save } = useSave(onDone);

  return (
    <Modal title={title} onClose={onClose} busy={saving}>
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
          {t('common.cancel')}
        </Button>
        <Button needsNetwork variant={tone} onClick={() => save(action)} disabled={saving}>
          {saving ? (busyLabel ?? t('common.deleting')) : (label ?? t('common.delete'))}
        </Button>
      </DialogActions>
    </Modal>
  );
}
