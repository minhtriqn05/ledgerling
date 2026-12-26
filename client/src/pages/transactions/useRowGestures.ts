import { useRef, useState, type MouseEvent, type PointerEvent } from 'react';

export const LONG_PRESS_MS = 450;
const START = 10; // a finger that moves less than this is only pressing
export const FAR_ENOUGH = 84;
const FAST = 0.6; // pixels in a millisecond: a flick does not have to go all the way

export type Swipe = 'left' | 'right';
interface Actions {
  onSwipe: Partial<Record<Swipe, () => void>>;
  onLongPress?: () => void;
}
interface Press {
  x: number;
  y: number;
  at: number;
  moved: number;
  timer: ReturnType<typeof setTimeout>;
  swiping: boolean;
}

// What a finger does with a row besides a tap: it is pulled to the left or to the right, or held. The row follows the finger
// without being drawn anew. A mouse has the buttons and the menu of the row, so only touches count.
// swiping: the side it is pulled to. The page keeps scrolling up and down (touch-action: pan-y in the stylesheet).
export function useRowGestures({ onSwipe, onLongPress }: Actions) {
  const press = useRef<Press>(null);
  const handled = useRef(false); // the tap that ends a pull or a long press opens nothing
  const [swiping, setSwiping] = useState<Swipe | null>(null);

  function end(element: HTMLElement) {
    clearTimeout(press.current?.timer);
    press.current = null;
    element.style.removeProperty('--pulled');
    setSwiping(null);
  }

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    handled.current = false;
    if (event.pointerType !== 'touch' || !event.isPrimary) return;
    const element = event.currentTarget;
    const timer = setTimeout(() => {
      if (!onLongPress) return;
      handled.current = true;
      end(element);
      navigator.vibrate?.(12);
      onLongPress();
    }, LONG_PRESS_MS);
    press.current = { x: event.clientX, y: event.clientY, at: event.timeStamp, moved: 0, timer, swiping: false };
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const now = press.current;
    if (!now) return;
    const x = event.clientX - now.x;
    const far = Math.abs(x);
    if (!now.swiping) {
      if (Math.max(far, Math.abs(event.clientY - now.y)) < START) return;
      clearTimeout(now.timer);
      if (far < Math.abs(event.clientY - now.y) || !onSwipe[x < 0 ? 'left' : 'right']) return end(event.currentTarget);
      now.swiping = true;
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    const side: Swipe = x < 0 ? 'left' : 'right';
    // To a side without an action it does not follow
    now.moved = onSwipe[side] ? x : 0;
    event.currentTarget.style.setProperty('--pulled', `${now.moved}px`);
    if (swiping !== side) setSwiping(side);
  }

  function onPointerUp(event: PointerEvent<HTMLElement>) {
    const now = press.current;
    end(event.currentTarget);
    if (!now?.swiping) return;
    handled.current = true;
    const fast = Math.abs(now.moved) / Math.max(1, event.timeStamp - now.at) > FAST;
    if (Math.abs(now.moved) >= FAR_ENOUGH || (fast && Math.abs(now.moved) > START * 2)) onSwipe[now.moved < 0 ? 'left' : 'right']?.();
  }

  function onClickCapture(event: MouseEvent) {
    if (!handled.current) return;
    handled.current = false;
    event.preventDefault();
    event.stopPropagation();
  }

  return {
    swiping,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: (event: PointerEvent<HTMLElement>) => end(event.currentTarget), onClickCapture },
  };
}
