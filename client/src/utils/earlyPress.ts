declare global {
  interface Window {
    pressedEarly?: string;
  }
}

// The landing page is on the screen before the code of the app has arrived, and its buttons can be pressed at once. The page itself
// then remembers which one it was (scripts/pagesInAdvance.js): the name in its data-early.
export function forgetPress() {
  window.pressedEarly = undefined;
}

// Presses it again once it works. Only now does the page stop listening: React has the drawn page before it has the code of its
// buttons, and a press in between would be lost.
export function pressAgain() {
  document.getElementById('root')?.removeAttribute('data-waiting');
  const name = window.pressedEarly;
  forgetPress();
  if (name) document.querySelector<HTMLElement>(`[data-early="${name}"]`)?.click();
}
