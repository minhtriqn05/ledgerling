import type { ComponentProps, ReactNode } from 'react';
import Alert from '../Alert/Alert.tsx';
import Button from '../Button/Button.tsx';
import DialogActions from '../Dialog/DialogActions.tsx';
import Form from '../Form/Form.tsx';
import Modal from '../Modal/Modal.tsx';
import ModalBody from '../Modal/ModalBody.tsx';

// A dialog about the account itself: a password is typed in it, so it stays open and says it above its button when the server refuses.
// busy and error come from useRequest (hooks/useRequest.ts). Any other prop (problems, onSubmit...) goes to the Form.
interface AccountDialogProps extends ComponentProps<typeof Form> {
  title: string;
  busy: boolean;
  error: string;
  submitLabel: ReactNode;
  tone?: ComponentProps<typeof Button>['variant'];
  canSubmit?: boolean;
  onClose: () => void;
}

export default function AccountDialog({ title, busy, error, submitLabel, tone, canSubmit = true, onClose, children, ...form }: AccountDialogProps) {
  return (
    <Modal title={title} onClose={onClose} busy={busy}>
      <Form {...form}>
        <ModalBody>
          {children}
          {error && <Alert>{error}</Alert>}
        </ModalBody>
        <DialogActions>
          <Button needsNetwork type="submit" variant={tone} disabled={busy || !canSubmit}>
            {submitLabel}
          </Button>
        </DialogActions>
      </Form>
    </Modal>
  );
}
