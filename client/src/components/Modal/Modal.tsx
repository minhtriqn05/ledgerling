import Dialog, { type DialogFrameProps } from '../Dialog/Dialog.tsx';
import { useSheet } from '../Dialog/useSheet.ts';
import styles from './Modal.module.css';

const PANEL_MOTION = {
  from: { opacity: 0, y: 40, scale: 0.97 },
  rest: { opacity: 1, y: 0, scale: 1 },
  to: { opacity: 0, y: 8, scale: 0.98 },
  enter: 0.36,
  exit: 0.18,
};

// A dialog in the middle of a dimmed page, on a phone a sheet at its bottom (see Dialog for the keyboard, the focus and the closing animation).
// `wide` gives the panel more room (for a table).
interface ModalProps extends Omit<DialogFrameProps, 'className' | 'panelClassName' | 'panelMotion'> {
  wide?: boolean;
}

export default function Modal({ wide = false, ...dialog }: ModalProps) {
  const sheet = useSheet(PANEL_MOTION);
  return (
    <Dialog
      className={styles.overlay}
      panelClassName={wide ? `${styles.panel} ${styles.wide}` : styles.panel}
      {...sheet}
      {...dialog}
    />
  );
}
