import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { IconName } from '../Icon.tsx';
import Button from '../Button/Button.tsx';
import DialogActions from '../Dialog/DialogActions.tsx';
import Modal from '../Modal/Modal.tsx';
import ModalBody from '../Modal/ModalBody.tsx';
import Form from './Form.tsx';
import type { FieldProblems } from './useField.ts';
import styles from './Form.module.css';

interface FormDialogProps {
  title: string;
  saving: boolean;
  away?: boolean;
  problems?: FieldProblems;
  submitLabel: ReactNode;
  submitIcon?: IconName;
  canSubmit?: boolean;
  onSubmit: () => void;
  onDelete?: () => void;
  onClose: () => void;
  children: ReactNode;
}

// The frame of every dialog that is a form: the fields, Cancel and the button that saves. In a low window the fields scroll
// between the title and the buttons.
// saving and away come from useSave (hooks/useSave.ts). problems and onSubmit: see Form.
// canSubmit: false while there is nothing to save. onDelete adds a Delete button on the left, away from the others.
export default function FormDialog({
  title, saving, away, problems, submitLabel, submitIcon, canSubmit = true, onSubmit, onDelete, onClose, children,
}: FormDialogProps) {
  const { t } = useTranslation();

  return (
    <Modal title={title} onClose={onClose} busy={saving} away={away}>
      <Form problems={problems} onSubmit={onSubmit}>
        <ModalBody>{children}</ModalBody>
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
      </Form>
    </Modal>
  );
}
