import type { GoalScene } from '../../utils/goalScenes.ts';
import { isRiceScene } from '../../utils/goalScenes.ts';
import { HEIGHT, WIDTH, mixtureOf, paint, paintStep, type Mixture } from './mixture.ts';

const SHORTEST_MS = 700;
const FOR_ALL_OF_IT_MS = 900;
const HALF_SEEN = 0.35;

export interface Growth {
  scene: GoalScene;
  from: number; // the share that was there when somebody last saw it
  to: number;
  dark: boolean;
  still: boolean;
  slow?: number; // so many times as long, for somebody who chooses between landscapes
}

// Moves the picture on the canvas from one share to the other. Returns what stops it.
function grow(canvas: HTMLCanvasElement, mixture: Mixture, { scene, from, to, dark, still, slow = 1 }: Growth) {
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(WIDTH, HEIGHT);
  const look = { dark, rice: isRiceScene(scene) };
  const first = still ? to : from;
  paint(image, mixture, first, look);
  context.putImageData(image, 0, 0);
  if (first === to) return undefined;

  let frame = 0;
  let before = from;
  const long = (SHORTEST_MS + FOR_ALL_OF_IT_MS * Math.abs(to - from)) * slow;
  function step(startedAt: number, now: number) {
    const passed = Math.min(1, (now - startedAt) / long);
    const share = from + (to - from) * (1 - (1 - passed) ** 3);
    paintStep(image, mixture, before, share, look);
    context.putImageData(image, 0, 0);
    before = share;
    if (passed < 1) frame = requestAnimationFrame((next) => step(startedAt, next));
  }

  // It changes while somebody looks
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.at(-1)!.isIntersecting) return;
      observer.disconnect();
      frame = requestAnimationFrame((now) => step(now, now));
    },
    { threshold: HALF_SEEN }
  );
  observer.observe(canvas);
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
  };
}

// Loads the pictures and draws. onReady: there is something on the canvas now.
export function showGrowth(canvas: HTMLCanvasElement, growth: Growth, onReady: () => void) {
  let stopped = false;
  let stop: (() => void) | undefined;
  mixtureOf(growth.scene).then(
    (mixture) => {
      if (stopped) return;
      stop = grow(canvas, mixture, growth);
      onReady();
    },
    // Without its pictures the card keeps the color of its sky
    () => undefined
  );
  return () => {
    stopped = true;
    stop?.();
  };
}
