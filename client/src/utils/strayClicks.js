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
function controlOf(target) {
  const control = target.closest?.(CONTROLS) ?? null;
  return control?.control ?? control;
}

let pressed = null; // the control of the last click
let focusReturn = null; // the last time a dialog gave the focus back: { to, at }

export const lastPressed = () => pressed;

// A dialog has just closed (hooks/useModal.js)
export function noteFocusReturn() {
  focusReturn = { to: document.activeElement, at: performance.now() };
}

const isSecondEnter = (event) => focusReturn?.to === event.target && event.timeStamp - focusReturn.at < SECOND_ENTER_MS;

function stop(event) {
  event.preventDefault();
  event.stopImmediatePropagation();
}

// Returns a function that stops listening
export function ignoreStrayClicks(win = window) {
  let last = null; // the click before: { control, time, x, y }
  let byFinger = false;

  // The browser counts the clicks of a mouse (detail), but not the taps of a finger
  function isSecond({ detail, timeStamp, clientX, clientY }) {
    if (detail > 1) return true;
    const near = Math.hypot(clientX - last.x, clientY - last.y) < DOUBLE_TAP_PX;
    return byFinger && near && timeStamp - last.time < DOUBLE_TAP_MS;
  }

  const isStray = (event) => last !== null && isSecond(event) && controlOf(event.target) !== last.control;

  function handlePointerDown(event) {
    byFinger = event.pointerType === 'touch';
  }

  // It would take the focus from the first field of the dialog that has just opened
  function handleMouseDown(event) {
    if (isStray(event)) stop(event);
  }

  function handleClick(event) {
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

  function handleKeyDown(event) {
    if (event.repeat && event.key === 'Enter' && event.target.closest?.('a, button')) event.preventDefault();
  }

  const listeners = { pointerdown: handlePointerDown, mousedown: handleMouseDown, click: handleClick, keydown: handleKeyDown };
  Object.entries(listeners).forEach(([name, listener]) => win.addEventListener(name, listener, true));
  return () => Object.entries(listeners).forEach(([name, listener]) => win.removeEventListener(name, listener, true));
}
