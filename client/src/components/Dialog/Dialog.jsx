import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { useTranslation } from 'react-i18next';
import { useModal } from '../../hooks/useModal.js';
import IconButton from '../IconButton/IconButton.jsx';
import { EASE_OUT } from '../Motion/ease.js';
import { useStill } from '../Motion/useStill.js';
import styles from './Dialog.module.css';

// A dialog leaves in one of two ways, both with the closing animation:
// - the page takes it away. It renders a dialog inside <AnimatePresence>: usePresence says that it is leaving, and
//   safeToRemove() lets React remove it once the animation is over;
// - away is true: it only goes out of sight, with everything that was typed in it, and it can come back.
function useLeaving(away, exitSeconds) {
  const [isPresent, safeToRemove] = usePresence();
  const [outOfSight, setOutOfSight] = useState(false);
  const leaving = away || !isPresent;
  if (!leaving && outOfSight) setOutOfSight(false);

  useEffect(() => {
    if (!leaving) return undefined;
    const timer = setTimeout(isPresent ? () => setOutOfSight(true) : safeToRemove, exitSeconds * 1000);
    return () => clearTimeout(timer);
  }, [leaving, isPresent, safeToRemove, exitSeconds]);
  return { leaving, outOfSight };
}

// What Modal (a box in the middle) and Drawer (a panel on the right) have in common, on the browser's own <dialog> element
// (hooks/useModal.js). It is closed as soon as it leaves: the page behind can be used while the panel still fades. By then
// it is an ordinary element, so it stands directly in <body>, where no card of the page can cut or move it.
// - onClose is called for Escape, the X button and a click on the dimmed area. `busy` (e.g. while saving) stops all three,
//   so a request in progress is not abandoned by accident.
// - panelMotion: { from, rest, to } where the panel starts, stays and leaves to, and { enter, exit } in seconds.
// - above: shown at the top of the panel, over the title.
export default function Dialog({
  title, onClose, busy = false, away = false, className, panelClassName, panelMotion, above, children, ...rest
}) {
  const { t } = useTranslation();
  const dialogRef = useRef(null);
  const titleId = useId();
  const still = useStill();
  const { leaving, outOfSight } = useLeaving(away, still ? 0 : panelMotion.exit);
  useModal(dialogRef, !leaving);

  // Escape fires "cancel". We close through onClose (the page unmounts the dialog) instead of the browser. A file field inside
  // fires one too, when no file was chosen: that is not about the dialog.
  function handleCancel(event) {
    if (event.target !== dialogRef.current) return;
    event.preventDefault();
    if (!busy) onClose();
  }

  // Escape cannot be refused for ever: the third one in a row closes the dialog without asking. While something is being
  // saved it opens again, or what was typed would stand on the page without its frame.
  function handleClosed(event) {
    if (event.target !== dialogRef.current || leaving || dialogRef.current.open) return;
    if (busy) dialogRef.current.showModal();
    else onClose();
  }

  // The <dialog> itself is the dimmed area; the panel inside is the box.
  function handleClick(event) {
    if (event.target === dialogRef.current && !busy) onClose();
  }

  const transition = still ? { duration: 0 } : { duration: leaving ? panelMotion.exit : panelMotion.enter, ease: EASE_OUT };

  return createPortal(
    <m.dialog
      ref={dialogRef}
      className={`${styles.overlay} ${className}`}
      aria-labelledby={titleId}
      inert={leaving}
      hidden={outOfSight}
      onCancel={handleCancel}
      onClose={handleClosed}
      onClick={handleClick}
      initial={still ? false : { opacity: 0 }}
      animate={{ opacity: leaving ? 0 : 1 }}
      transition={transition}
      {...rest}
    >
      <m.div
        className={`${styles.panel} ${panelClassName}`}
        initial={still ? false : panelMotion.from}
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
      </m.div>
    </m.dialog>,
    document.body
  );
}
