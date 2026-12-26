import Dialog from '../Dialog/Dialog.jsx';
import styles from './Modal.module.css';

const PANEL_MOTION = {
  from: { opacity: 0, y: 12, scale: 0.98 },
  rest: { opacity: 1, y: 0, scale: 1 },
  to: { opacity: 0, y: 8, scale: 0.98 },
  enter: 0.24,
  exit: 0.18,
};

// A dialog in the middle of a dimmed page (see Dialog for the keyboard, the focus and the closing animation).
// `wide` gives the panel more room (for a table).
export default function Modal({ wide = false, ...dialog }) {
  return (
    <Dialog
      className={styles.overlay}
      panelClassName={wide ? `${styles.panel} ${styles.wide}` : styles.panel}
      panelMotion={PANEL_MOTION}
      {...dialog}
    />
  );
}
