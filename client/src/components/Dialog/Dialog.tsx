import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode, type RefObject, type SyntheticEvent } from 'react';
import { createPortal } from 'react-dom';
import { usePresence, type HTMLMotionProps, type TargetAndTransition } from 'motion/react';
import * as m from 'motion/react-m';
import { useTranslation } from 'react-i18next';
import { useModal } from '../../hooks/useModal.ts';
import { useSheetDrag } from '../../hooks/useSheetDrag.ts';
import IconButton from '../IconButton/IconButton.tsx';
import { EASE_OUT } from '../Motion/ease.ts';
import { useStill } from '../Motion/useStill.ts';
import styles from './Dialog.module.css';

// A dialog leaves in one of two ways, both with the closing animation:
// - the page takes it away. It renders a dialog inside <AnimatePresence>: usePresence says that it is leaving, and
//   safeToRemove() lets React remove it once the animation is over;
// - away is true: it only goes out of sight, with everything that was typed in it, and it can come back.
function useLeaving(away: boolean, exitSeconds: number) {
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
// (hooks/useModal.ts). It is closed as soon as it leaves: the page behind can be used while the panel still fades. By then
// it is an ordinary element, so it stands directly in <body>, where no card of the page can cut or move it.
// - onClose is called for Escape, the X button and a click on the dimmed area. `busy` (e.g. while saving) stops all three,
//   so a request in progress is not abandoned by accident.
// - panelMotion: { from, rest, to } where the panel starts, stays and leaves to, and { enter, exit } in seconds.
// - atOnce: it opens and closes without motion, for what somebody opens dozens of times a day with the keyboard.
// - sheet: it stands at the bottom of a phone (useSheet.ts), and a finger can pull it down by its header.
// - above: shown at the top of the panel, over the title.
export interface DialogFrameProps extends Omit<HTMLMotionProps<'dialog'>, 'title' | 'children' | 'className' | 'onClose'> {
  title: ReactNode;
  onClose: () => void;
  busy?: boolean;
  away?: boolean;
  atOnce?: boolean;
  sheet?: boolean;
  className?: string;
  panelClassName?: string;
  panelMotion: { from: TargetAndTransition; rest: TargetAndTransition; to: TargetAndTransition; enter: number; exit: number };
  above?: ReactNode;
  children?: ReactNode;
}

type ModalRef = RefObject<HTMLDialogElement | null>;

// Every way to close it without a button
function useWaysOut(dialogRef: ModalRef, { leaving, busy, onClose }: { leaving: boolean; busy: boolean; onClose: () => void }) {
  return {
    // Escape fires "cancel". We close through onClose (the page unmounts the dialog) instead of the browser. A file field inside
    // fires one too, when no file was chosen: that is not about the dialog.
    onCancel(event: SyntheticEvent<HTMLDialogElement>) {
      if (event.target !== dialogRef.current) return;
      event.preventDefault();
      if (!busy) onClose();
    },
    // Escape cannot be refused for ever: the third one in a row closes the dialog without asking. While something is being
    // saved it opens again, or what was typed would stand on the page without its frame.
    onClose(event: SyntheticEvent<HTMLDialogElement>) {
      if (event.target !== dialogRef.current || leaving || dialogRef.current.open) return;
      if (busy) dialogRef.current.showModal();
      else onClose();
    },
    // The <dialog> itself is the dimmed area; the panel inside is the box.
    onClick(event: MouseEvent<HTMLDialogElement>) {
      if (event.target === dialogRef.current && !busy) onClose();
    },
  };
}

export default function Dialog({
  title, onClose, busy = false, away = false, atOnce = false, sheet = false, className, panelClassName, panelMotion, above, children, ...rest
}: DialogFrameProps) {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const calm = useStill();
  const still = calm || atOnce;
  const { leaving, outOfSight } = useLeaving(away, still ? 0 : panelMotion.exit);
  useModal(dialogRef, !leaving);
  const drag = useSheetDrag(panelRef, { enabled: sheet && !busy, onClose });

  const waysOut = useWaysOut(dialogRef, { leaving, busy, onClose });
  const transition = still ? { duration: 0 } : { duration: leaving ? panelMotion.exit : panelMotion.enter, ease: EASE_OUT };

  return createPortal(
    <m.dialog
      ref={dialogRef}
      className={`${styles.overlay} ${className}`}
      aria-labelledby={titleId}
      inert={leaving}
      hidden={outOfSight}
      {...waysOut}
      initial={still ? false : { opacity: 0 }}
      animate={{ opacity: leaving ? 0 : 1 }}
      transition={transition}
      {...rest}
    >
      <m.div
        ref={panelRef}
        className={`${styles.panel} ${panelClassName}`}
        initial={still ? false : panelMotion.from}
        animate={leaving ? panelMotion.to : panelMotion.rest}
        transition={transition}
      >
        {above}
        <div className={`${styles.header} ${sheet ? styles.handle : ''}`} {...drag}>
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
