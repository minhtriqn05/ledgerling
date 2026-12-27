import type { ReactNode } from 'react';
import Modal from '../Modal/Modal.tsx';
import styles from './MessageDialog.module.css';

// A short message with the buttons that answer it (children). Nothing is sent to the API by it, so it also works
// offline; a question that sends a request is a ConfirmDialog.
interface MessageDialogProps {
  title: string;
  text: ReactNode;
  onClose: () => void;
  children: ReactNode;
}

export default function MessageDialog({ title, text, onClose, children }: MessageDialogProps) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className={styles.text}>{text}</p>
      <div className={styles.actions}>{children}</div>
    </Modal>
  );
}
