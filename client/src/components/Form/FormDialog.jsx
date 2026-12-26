import { useTranslation } from 'react-i18next';
import Alert from '../Alert/Alert.jsx';
import Button from '../Button/Button.jsx';
import DialogActions from '../Dialog/DialogActions.jsx';
import Modal from '../Modal/Modal.jsx';
import styles from './Form.module.css';

// The frame of every dialog that is a form: the fields, the message of a wrong field, Cancel and the button that saves.
// saving and error come from useSave (hooks/useSave.js). onSubmit() checks the fields and sends them.
// canSubmit: false while there is nothing to save. onDelete adds a Delete button on the left, away from the others.
export default function FormDialog({
  title, saving, error, submitLabel, submitIcon, canSubmit = true, onSubmit, onDelete, onClose, children,
}) {
  const { t } = useTranslation();

  function handleSubmit(event) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <Modal title={title} onClose={onClose} busy={saving}>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {children}
        {error && <Alert>{error}</Alert>}
        <DialogActions className={styles.actions}>
          {onDelete && (
            <Button needsNetwork variant="danger" className={styles.deleteButton} onClick={onDelete} disabled={saving}>
              {t('common.delete')}
            </Button>
          )}
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button needsNetwork type="submit" icon={submitIcon} disabled={saving || !canSubmit}>
            {saving ? t('common.saving') : submitLabel}
          </Button>
        </DialogActions>
      </form>
    </Modal>
  );
}
