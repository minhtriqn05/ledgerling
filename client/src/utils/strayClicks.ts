// Clicks that nobody meant:
// - the second click of a double click, when the first one has changed what is under the mouse: a row was deleted, and the
//   trash button of the next one took its place; a dialog opened or closed, and the click goes to what is behind it;
// - a second Enter, when the first one closed a dialog: the focus is back on the button that opens it;
// - a key that is held down on a button, which would press it again and again.
// They are stopped before the page hears of them. A second click on the same button goes through.
const DOUBLE_TAP_MS = 350;
const DOUBLE_TAP_PX = 20;
const SECOND_ENTER_MS = 400;

const CONTROLS = 'a, button, input, label, select, summary, textarea, li, tr';

// A label and its field are one: the browser turns a click on the label into one on the field
// A label stands for its field
function controlOf(target: EventTarget | null) {
  const control = (target as Partial<Element> | null)?.closest?.(CONTROLS) ?? null;
  return (control as Partial<HTMLLabelElement> | null)?.control ?? control;
}

let pressed: Element | null = null; // the control of the last click
let focusReturn: { to: Element | null; at: number } | null = null; // the last time a dialog gave the focus back: { to, at }

export const lastPressed = () => pressed;

// A dialog has just closed (hooks/useModal.ts)
export function noteFocusReturn() {
  focusReturn = { to: document.activeElement, at: performance.now() };
}

const isSecondEnter = (event: Event) =>
  focusReturn !== null && focusReturn.to === event.target && event.timeStamp - focusReturn.at < SECOND_ENTER_MS;

function stop(event: Event) {
  event.preventDefault();
  event.stopImmediatePropagation();
}

// Returns a function that stops listening
export function ignoreStrayClicks(win: Window = window) {
  let last: { control: Element | null; time: number; x: number; y: number } | null = null; // the click before: { control, time, x, y }
  let byFinger = false;

  // The browser counts the clicks of a mouse (detail), but not the taps of a finger
  function isSecond({ detail, timeStamp, clientX, clientY }: MouseEvent) {
    if (!last) return false;
    if (detail > 1) return true;
    const near = Math.hypot(clientX - last.x, clientY - last.y) < DOUBLE_TAP_PX;
    return byFinger && near && timeStamp - last.time < DOUBLE_TAP_MS;
  }

  const isStray = (event: MouseEvent) => isSecond(event) && controlOf(event.target) !== last?.control;

  function handlePointerDown(event: PointerEvent) {
    byFinger = event.pointerType === 'touch';
  }

  // It would take the focus from the first field of the dialog that has just opened
  function handleMouseDown(event: MouseEvent) {
    if (isStray(event)) stop(event);
  }

  function handleClick(event: MouseEvent) {
    // 0: from the keyboard, or from a label for its field
    if (event.detail === 0) {
      if (isSecondEnter(event)) stop(event);
      return;
    }
    const stray = isStray(event);
    if (stray) stop(event);
    if (!stray) pressed = controlOf(event.target);
    last = { control: pressed, time: event.timeStamp, x: event.clientX, y: event.clientY };
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.repeat && event.key === 'Enter' && (event.target as Partial<Element>).closest?.('a, button')) event.preventDefault();
  }

  const listeners = { pointerdown: handlePointerDown, mousedown: handleMouseDown, click: handleClick, keydown: handleKeyDown };
  Object.entries(listeners).forEach(([name, listener]) => win.addEventListener(name, listener as EventListener, true));
  return () => Object.entries(listeners).forEach(([name, listener]) => win.removeEventListener(name, listener as EventListener, true));
}
