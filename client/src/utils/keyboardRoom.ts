// The keyboard of a phone lies over the bottom of the page, and the page does not know. Browsers on Android can make the window
// smaller instead (interactive-widget in index.html). Safari only tells how much of the window is still to be seen: that is kept
// in the CSS variable --keyboard, and the dialogs stand above it.
const root = () => document.documentElement;

// Less than this is a bar of the browser that comes and goes while the page scrolls
const LEAST = 120;

export function watchKeyboard(viewport: VisualViewport | null = window.visualViewport) {
  if (!viewport) return;
  function measure() {
    // Somebody who has zoomed in sees less of the window too, and that is no keyboard
    const covered = viewport!.scale > 1.01 ? 0 : window.innerHeight - viewport!.height - viewport!.offsetTop;
    if (covered > LEAST) root().style.setProperty('--keyboard', `${Math.round(covered)}px`);
    else root().style.removeProperty('--keyboard');
  }
  viewport.addEventListener('resize', measure);
  viewport.addEventListener('scroll', measure);
}
