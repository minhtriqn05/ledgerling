import { makeRuler, type Place } from '../ruler.ts';
import type { Stage } from './stage.ts';
import { clamp, lookAt } from './timeline.ts';

export interface Scenes {
  night: Element;
  mist: Element;
  paper: Element; // the bright sheet with the text. It covers the canvas.
  closing: Element;
}

const SCROLL_LATE = 120; // milliseconds
const POINTER_LATE = 230;

// How much of the way to its goal something goes in `ms` when it follows `late` milliseconds behind: the same on a screen with 60
// frames a second and on one with 120
const share = (ms: number, late: number) => 1 - Math.exp(-ms / late);

// The scroll as the canvas follows it. A wheel moves the page in jumps and a finger never at the same pace; a moment behind them the
// film glides. A jump over more than a window (the End key, a link) is not a movement: there it is at once.
export function makeScroll(start: number) {
  let real = start;
  let shown = start;
  return {
    step(now: number, ms: number) {
      const jumped = Math.abs(now - real) > window.innerHeight;
      real = now;
      shown = jumped || Math.abs(now - shown) < 0.5 ? now : shown + (now - shown) * share(ms, SCROLL_LATE);
      return shown;
    },
    isResting: () => shown === real,
  };
}

// Reads the scroll of the page and says what the canvas has to show
export function makeCamera(scenes: Scenes, signal: AbortSignal) {
  const ruler = makeRuler(scenes, signal);
  const scroll = makeScroll(window.scrollY);
  let mistSince: number | null = null;

  // How far a scene that is higher than the window has been scrolled
  const progressOf = ({ top, height }: Place, at: number) => clamp((at - top) / (height - ruler.window.height));
  // The sheet itself does not follow late, so where it is comes from the real scroll
  const paperNow = () => {
    const { top, height } = ruler.places.paper;
    return { top: top - window.scrollY, bottom: top + height - window.scrollY };
  };

  return {
    isResting: scroll.isResting,
    isInMist: () => ruler.places.mist.top - window.scrollY < 40 && paperNow().top > 0,
    // null while the bright sheet covers all of the canvas
    look(time: number, ms: number, pointer: [number, number], has: Stage['has']) {
      const { night, mist, closing } = ruler.places;
      const { width, height } = ruler.window;
      const paper = paperNow();
      const covered = paper.top <= 0 && paper.bottom >= height;
      // Nobody sees the canvas catch up behind the sheet
      const at = scroll.step(window.scrollY, covered ? Infinity : ms);
      if (covered) return null;
      const isClosing = paper.bottom < height;
      const nightAt = progressOf(night, at);
      if (nightAt >= 1 && !isClosing) mistSince ??= time;
      const moment = {
        night: nightAt,
        mist: progressOf(mist, at),
        closing: progressOf(closing, at),
        time,
        sinceMist: mistSince === null ? 0 : time - mistSince,
        pointer,
        wide: width / height,
        has,
      };
      return lookAt(moment, isClosing);
    },
  };
}

// The pointer from -1 to 1, up is positive. The picture follows it a little late, as something heavy would.
export function makePointer() {
  const [at, to] = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
  return {
    // x, y: from 0 to 1, from the top left
    move(x: number, y: number) {
      to.x = x * 2 - 1;
      to.y = 1 - y * 2;
    },
    step(ms: number): [number, number] {
      at.x += (to.x - at.x) * share(ms, POINTER_LATE);
      at.y += (to.y - at.y) * share(ms, POINTER_LATE);
      return [at.x, at.y];
    },
  };
}
