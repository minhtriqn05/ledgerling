import { flushSync } from 'react-dom';

const DURATION_MS = 460;
const HOLE = 0.42; // the side of the square hole, as a share of the radius of the coin

// The outline of a coin around a point: round outside, square inside. Every outline has the same commands, so the browser can
// draw the ones in between.
function coin(x: number, y: number, radius: number, hole: number) {
  const half = hole / 2;
  const round = `M${x - radius} ${y}a${radius} ${radius} 0 1 0 ${2 * radius} 0a${radius} ${radius} 0 1 0 ${-2 * radius} 0Z`;
  return `path(evenodd, "${round}M${x - half} ${y - half}h${hole}v${hole}h${-hole}Z")`;
}

// Changes the look of the whole page, which spreads from the button as a coin that grows until it covers everything. The change
// is made at once; only the picture of it takes half a second, and a second press starts over from what is on screen. Without a
// button (the keyboard), with less motion, or in a browser that cannot do it, it is simply there.
export function revealFrom(button: Element | undefined, change: () => void) {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!button || calm || !document.startViewTransition) {
    change();
    return;
  }
  const { left, top, width, height } = button.getBoundingClientRect();
  const x = left + width / 2;
  const y = top + height / 2;
  const farthest = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

  const root = document.documentElement;
  root.dataset.revealing = '';
  const transition = document.startViewTransition(() => flushSync(change));
  const grow = () =>
    root.animate(
      [
        { clipPath: coin(x, y, 1, HOLE) },
        { clipPath: coin(x, y, farthest * 0.8, farthest * 0.8 * HOLE), offset: 0.62 },
        { clipPath: coin(x, y, farthest * 1.02, 0) },
      ],
      { duration: DURATION_MS, easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)', pseudoElement: '::view-transition-new(root)' }
    );
  // Another press skips this one: that is nothing wrong
  transition.ready.then(grow, () => {});
  transition.finished.finally(() => delete root.dataset.revealing);
}
