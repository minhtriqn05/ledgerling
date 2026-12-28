import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { IconName } from '../Icon.tsx';
import Button from '../Button/Button.tsx';
import DialogActions from '../Dialog/DialogActions.tsx';
import Modal from '../Modal/Modal.tsx';
import ModalBody from '../Modal/ModalBody.tsx';
import { useOnline } from '../../hooks/useOnline.ts';
import Form from './Form.tsx';
import Hint from './Hint.tsx';
import type { FieldProblems } from './useField.ts';

interface FormDialogProps {
  title: string;
  saving: boolean;
  away?: boolean;
  problems?: FieldProblems;
  submitLabel: ReactNode;
  submitIcon?: IconName;
  canSubmit?: boolean;
  needsNetwork?: boolean;
  whyNetwork?: string;
  onSubmit: () => void;
  onDelete?: () => void;
  deleteLabel?: string;
  onClose: () => void;
  children: ReactNode;
}

// The frame of every dialog that is a form: the fields and the button that saves; the cross in its title closes it. In a low
// window the fields scroll between the title and the buttons.
// saving and away come from useSave (hooks/useSave.ts). problems and onSubmit: see Form.
// needsNetwork: false when what it saves can wait on the device (outbox/). whyNetwork: said while there is none, for a form that
// somebody may well open then. canSubmit: false while there is nothing to save. onDelete adds a button on the left that deletes what is
// edited (deleteLabel: its words).
export default function FormDialog({
  title, saving, away, problems, submitLabel, submitIcon, canSubmit = true, needsNetwork = true, whyNetwork, onSubmit, onDelete, deleteLabel, onClose, children,
}: FormDialogProps) {
  const { t } = useTranslation();
  const online = useOnline();

  return (
    <Modal title={title} onClose={onClose} busy={saving} away={away}>
      <Form problems={problems} onSubmit={onSubmit}>
        <ModalBody>
          {whyNetwork && needsNetwork && !online && <Hint>{whyNetwork}</Hint>}
          {children}
        </ModalBody>
        <DialogActions>
          {onDelete && (
            <Button needsNetwork={needsNetwork} variant="danger" onClick={onDelete} disabled={saving}>
              {deleteLabel ?? t('common.delete')}
            </Button>
          )}
          <Button needsNetwork={needsNetwork} type="submit" icon={submitIcon} disabled={saving || !canSubmit}>
            {saving ? t('common.saving') : submitLabel}
          </Button>
        </DialogActions>
      </Form>
    </Modal>
  );
}
