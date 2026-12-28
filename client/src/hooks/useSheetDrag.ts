import { useRef, type PointerEvent, type RefObject } from 'react';

const FAR = 0.3; // of the height of the sheet
const FAST = 0.5; // pixels in a millisecond: a flick does not have to go all the way
const BACK = 'translate 200ms var(--ease-out)';

interface SheetDragOptions {
  enabled: boolean;
  onClose: () => void;
}

// A sheet at the bottom of a phone follows the finger that pulls it down by its header, and closes when it was pulled far or
// fast enough. Otherwise, and when it is not allowed to close (a question about unsaved changes), it goes back.
// It moves with the CSS property translate: the opening and closing animation of the panel (Dialog.tsx) uses transform, so the
// two add up, and a sheet that closes goes on from where the finger left it.
export function useSheetDrag(panelRef: RefObject<HTMLElement | null>, { enabled, onClose }: SheetDragOptions) {
  const drag = useRef<{ y: number; at: number; moved: number } | null>(null);

  function goBack() {
    const panel = panelRef.current;
    if (!panel) return;
    panel.style.transition = BACK;
    panel.style.translate = '';
  }

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (!enabled || event.pointerType !== 'touch' || !event.isPrimary || (event.target as Element).closest('button, a, input')) return;
    drag.current = { y: event.clientY, at: event.timeStamp, moved: 0 };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    // Caught on its way back, it stops under the finger
    if (panelRef.current) panelRef.current.style.transition = 'none';
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    if (!drag.current || !panelRef.current) return;
    const far = event.clientY - drag.current.y;
    // There is nothing above: it gives way a little, so the finger feels that it is held
    drag.current.moved = far > 0 ? far : far / 8;
    panelRef.current.style.translate = `0 ${drag.current.moved}px`;
  }

  function onPointerUp(event: PointerEvent<HTMLElement>) {
    const now = drag.current;
    const panel = panelRef.current;
    drag.current = null;
    if (!now || !panel) return;
    const fast = now.moved / Math.max(1, event.timeStamp - now.at) > FAST;
    if (now.moved < panel.offsetHeight * FAR && !(fast && now.moved > 24)) return goBack();
    onClose();
    // By the next frame a sheet that closes is no open dialog any more (useModal.ts)
    requestAnimationFrame(() => panel.closest('dialog')?.open && goBack());
  }

  function onPointerCancel() {
    drag.current = null;
    goBack();
  }

  return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel };
}
