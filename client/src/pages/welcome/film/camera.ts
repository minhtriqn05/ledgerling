import type { Stage } from './stage.ts';
import { clamp, lookAt } from './timeline.ts';

export interface Scenes {
  night: Element;
  mist: Element;
  paper: Element; // the bright sheet with the text. It covers the canvas.
  closing: Element;
}

// How far the reader has scrolled through a scene that is higher than the window
function progressOf(scene: Element) {
  const { top, height } = scene.getBoundingClientRect();
  return clamp(-top / (height - window.innerHeight));
}

// Reads the scroll of the page and says what the canvas has to show, or null while the bright sheet covers all of it
export function makeCamera(scenes: Scenes) {
  let mistSince: number | null = null;

  return (time: number, pointer: [number, number], has: Stage['has']) => {
    const paper = scenes.paper.getBoundingClientRect();
    if (paper.top <= 0 && paper.bottom >= window.innerHeight) return null;
    const night = progressOf(scenes.night);
    const isClosing = paper.bottom < window.innerHeight;
    if (night >= 1 && !isClosing) mistSince ??= time;
    const moment = {
      night,
      mist: progressOf(scenes.mist),
      closing: progressOf(scenes.closing),
      time,
      sinceMist: mistSince === null ? 0 : time - mistSince,
      pointer,
      wide: window.innerWidth / window.innerHeight,
      has,
    };
    return lookAt(moment, isClosing);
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
    step(): [number, number] {
      at.x += (to.x - at.x) * 0.07;
      at.y += (to.y - at.y) * 0.07;
      return [at.x, at.y];
    },
  };
}
