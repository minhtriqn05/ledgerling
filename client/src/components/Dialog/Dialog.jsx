import { useEffect, useId, useRef } from 'react';
import { motion, useReducedMotion, usePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { useRestoreFocus } from '../../hooks/useRestoreFocus.js';
import IconButton from '../IconButton/IconButton.jsx';
import { EASE_OUT } from '../Motion/ease.js';
import styles from './Dialog.module.css';

function useOpenDialog(dialogRef) {
  // The focus goes back to what opened it (a button) when it is gone
  useRestoreFocus();

  useEffect(() => {
    const dialog = dialogRef.current;
    // StrictMode runs effects twice in dev; showModal() on an open dialog would throw.
    if (!dialog.open) dialog.showModal();
    // React's autoFocus runs before the dialog is open, so it does not work here. An element marked with
    // data-autofocus gets the focus instead; without one, the browser focuses the first button (the X).
    dialog.querySelector('[data-autofocus]')?.focus();

    // The page behind must not scroll while the dialog is open.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [dialogRef]);
}

// To play the closing animation, the page renders a dialog inside <AnimatePresence>: usePresence tells it that it is
// leaving, and safeToRemove() lets React remove it once the animation has finished.
function useLeaving(exitSeconds) {
  const [isPresent, safeToRemove] = usePresence();
  useEffect(() => {
    if (isPresent) return undefined;
    const timer = setTimeout(safeToRemove, exitSeconds * 1000);
    return () => clearTimeout(timer);
  }, [isPresent, safeToRemove, exitSeconds]);
  return !isPresent;
}

// What Modal (a box in the middle) and Drawer (a panel on the right) have in common. It uses the browser's own <dialog>
// element: showModal() keeps the keyboard focus inside, closes on Escape and makes the page behind unclickable.
// - onClose is called for Escape, the X button and a click on the dimmed area. `busy` (e.g. while saving) stops all three,
//   so a request in progress is not abandoned by accident.
// - panelMotion: { from, rest, to } where the panel starts, stays and leaves to, and { enter, exit } in seconds.
// - above: shown at the top of the panel, over the title.
export default function Dialog({ title, onClose, busy = false, className, panelClassName, panelMotion, above, children, ...rest }) {
  const { t } = useTranslation();
  const dialogRef = useRef(null);
  const titleId = useId();
  const reduced = useReducedMotion();
  const leaving = useLeaving(reduced ? 0 : panelMotion.exit);
  useOpenDialog(dialogRef);

  // Escape fires "cancel". We close through onClose (the page unmounts the dialog) instead of the browser.
  function handleCancel(event) {
    event.preventDefault();
    if (!busy) onClose();
  }

  // The <dialog> itself is the dimmed area; the panel inside is the box.
  function handleClick(event) {
    if (event.target === dialogRef.current && !busy) onClose();
  }

  const transition = reduced ? { duration: 0 } : { duration: leaving ? panelMotion.exit : panelMotion.enter, ease: EASE_OUT };

  return (
    <motion.dialog
      ref={dialogRef}
      className={`${styles.overlay} ${className}`}
      aria-labelledby={titleId}
      onCancel={handleCancel}
      onClick={handleClick}
      initial={reduced ? false : { opacity: 0 }}
      animate={{ opacity: leaving ? 0 : 1 }}
      transition={transition}
      {...rest}
    >
      <motion.div
        className={`${styles.panel} ${panelClassName}`}
        initial={reduced ? false : panelMotion.from}
        animate={leaving ? panelMotion.to : panelMotion.rest}
        transition={transition}
      >
        {above}
        <div className={styles.header}>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          <IconButton icon="x" label={t('common.close')} onClick={onClose} disabled={busy} />
        </div>
        {children}
      </motion.div>
    </motion.dialog>
  );
}
