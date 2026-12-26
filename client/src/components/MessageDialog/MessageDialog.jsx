import Modal from '../Modal/Modal.jsx';
import styles from './MessageDialog.module.css';

// A short message with the buttons that answer it (children). Nothing is sent to the API by it, so it also works
// offline; a question that sends a request is a ConfirmDialog.
export default function MessageDialog({ title, text, onClose, children }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className={styles.text}>{text}</p>
      <div className={styles.actions}>{children}</div>
    </Modal>
  );
}
