declare global {
  interface Window {
    pressedEarly?: string;
  }
}

// The landing page is on the screen before the code of the app has arrived, and its buttons can be pressed at once. The page itself
// then remembers which one it was (scripts/pagesInAdvance.js): the name in its data-early. This presses it again once it works.
export function pressAgain() {
  const name = window.pressedEarly;
  window.pressedEarly = undefined;
  if (name) document.querySelector<HTMLElement>(`[data-early="${name}"]`)?.click();
}
