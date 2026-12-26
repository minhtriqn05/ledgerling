import { useLayoutEffect, useRef } from 'react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { useTranslation } from 'react-i18next';
import { EASE_OUT } from '../Motion/ease.js';
import { useStill } from '../Motion/useStill.js';
import Toast from './Toast.jsx';
import styles from './Toast.module.css';

const SECONDS = 0.2;
const isDialogOpen = () => document.querySelector('dialog[open]') !== null;

// Opens the stack with its first toast. Returns what closes it when the last one has gone.
// Its place (Toast.module.css) is chosen for a toast that stands alone, and stays: it does not jump when a dialog closes
// meanwhile.
function useStack(ref, toasts, still) {
  const previous = useRef({ count: 0, newest: 0 });
  const count = toasts.length;
  const last = toasts.at(-1)?.id ?? 0;

  // Before the next paint, and before useSliding measures where the toasts are
  useLayoutEffect(() => {
    const element = ref.current;
    const before = previous.current;
    // The number of toasts does not say whether there is a new one: the same words again take the place of the first ones
    const isNew = last > before.newest;
    previous.current = { count, newest: count === 0 ? 0 : Math.max(last, before.newest) };
    if (isNew && count === 1) element.toggleAttribute('data-over-dialog', isDialogOpen());
    if (!element.showPopover) return;

    const isOpen = element.matches(':popover-open');
    if (count === 0) {
      // With animations the stack is hidden after the last toast has faded out (onEmpty)
      if (isOpen && still) element.hidePopover();
    } else if (!isOpen) {
      element.showPopover();
    } else if (isNew && isDialogOpen()) {
      // Hide and show again to move the stack above a dialog that opened after it.
      element.hidePopover();
      element.showPopover();
    }
  }, [ref, count, last, still]);

  return function hideWhenEmpty() {
    const element = ref.current;
    if (previous.current.count === 0 && element?.showPopover && element.matches(':popover-open')) element.hidePopover();
  };
}

// The toasts next to one that came or left slide into their new places
function useSliding(stackRef, toasts, still) {
  const places = useRef(new Map());

  useLayoutEffect(() => {
    const before = places.current;
    places.current = new Map();
    for (const element of stackRef.current.children) {
      const place = element.offsetTop;
      const moved = (before.get(element) ?? place) - place;
      places.current.set(element, place);
      if (moved === 0 || still) continue;
      element.animate([{ transform: `translateY(${moved}px)` }, { transform: 'none' }], {
        duration: SECONDS * 1000,
        easing: `cubic-bezier(${EASE_OUT})`,
      });
    }
  }, [stackRef, toasts, still]);
}

// The toasts with their movement: a new one comes from the nearest edge, one that leaves goes to the right (out of the way at
// once: popLayout).
function MovingToasts({ toasts, onDismiss, onEmpty }) {
  return (
    <AnimatePresence initial={false} mode="popLayout" onExitComplete={onEmpty}>
      {toasts.map((toast) => (
        <m.div
          key={toast.id}
          initial={{ opacity: 0, y: 'var(--toast-from)', scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, x: 24 }}
          transition={{ duration: SECONDS, ease: EASE_OUT }}
        >
          <Toast toast={toast} onDismiss={onDismiss} />
        </m.div>
      ))}
    </AnimatePresence>
  );
}

// The stack of toasts: above the + button, over a dialog at the top.
// It is a popover (manual), which the browser draws in the "top layer". Without that, a toast
// raised while a <dialog> is open (e.g. a server error in the transaction form) would hide behind the dialog.
// Browsers without popovers (Safari before 17, Firefox before 125) show it as an ordinary box: nothing to open or close.
export default function ToastViewport({ toasts, onDismiss }) {
  const { t } = useTranslation();
  const still = useStill();
  const ref = useRef(null);
  const hideWhenEmpty = useStack(ref, toasts, still);
  useSliding(ref, toasts, still);

  return (
    <div ref={ref} popover="manual" className={styles.viewport} role="region" aria-label={t('common.messages')}>
      {still ? (
        toasts.map((toast) => <Toast key={toast.id} toast={toast} onDismiss={onDismiss} />)
      ) : (
        <MovingToasts toasts={toasts} onDismiss={onDismiss} onEmpty={hideWhenEmpty} />
      )}
    </div>
  );
}
