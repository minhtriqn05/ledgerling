import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useSave } from '../../hooks/useSave.ts';
import Button from '../Button/Button.tsx';
import DialogActions from '../Dialog/DialogActions.tsx';
import Modal from '../Modal/Modal.tsx';
import styles from './ConfirmDialog.module.css';

// "Are you sure?" before something is deleted, or changed for somebody else.
// - name and details: what it is about, in a soft box. text: what happens next.
// - action() sends the request; onDone(answer) runs after the API said OK, and closes the dialog. show() is optional: it shows
//   the change at once and returns what takes it back (hooks/useSave.ts).
// - label and busyLabel: the words of the button ("Delete", "Deleting…" when left out).
// Without an action it only says why something cannot be done, and has one button to close it.
interface ConfirmDialogProps<Saved> {
  title: string;
  name?: ReactNode;
  details?: ReactNode;
  text: ReactNode;
  tone?: 'danger' | 'primary';
  label?: string;
  busyLabel?: string;
  action?: () => Promise<Saved>;
  show?: () => () => void;
  onDone?: (saved: Saved) => void;
  onClose: () => void;
}

export default function ConfirmDialog<Saved>(props: ConfirmDialogProps<Saved>) {
  const { title, name, details, text, tone = 'danger', label, busyLabel, action, show, onDone, onClose } = props;
  const { t } = useTranslation();
  // Only a dialog with an action saves anything, and that one has an onDone
  const { saving, away, save } = useSave(onDone as (saved: Saved) => void);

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
