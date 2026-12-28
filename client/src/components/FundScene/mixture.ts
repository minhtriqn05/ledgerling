import type { GoalScene } from '../../utils/goalScenes.ts';
import { fundPicture } from './pictures.ts';

// A landscape that changes with the money: two pictures of the same place, and a third one whose brightness says which points
// change first. The points are sorted by it once, so a frame only paints the ones whose turn it is.
export const WIDTH = 640;
export const HEIGHT = 488;
const LEVELS = 256;
const LAST = LEVELS - 1; // a point that never waits, such as the sky
const EDGE = 9; // so many levels are on their way at the same time
const REACH = 250; // the level that a full goal reaches
const RIPE_FROM = 0.94; // of the target
const RIPE = [0.34, 0.04, -0.5]; // what the last of it adds to the red, the green and the blue of a rice field
const NIGHT = [0.42, 0.56, 0.64];
const DAY = [1, 1, 1];

export interface Mixture {
  start: Uint8ClampedArray;
  full: Uint8ClampedArray;
  firstOf: Uint32Array; // where the points of each level begin in `points`
  points: Uint32Array;
}

async function pixelsOf(url: string, smooth: boolean) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.imageSmoothingEnabled = smooth;
  context.drawImage(image, 0, 0, WIDTH, HEIGHT);
  return context.getImageData(0, 0, WIDTH, HEIGHT).data;
}

async function load(scene: GoalScene): Promise<Mixture> {
  // One after the other: together they would hold up a page that is being scrolled
  const start = await pixelsOf(fundPicture(scene, 'start'), true);
  const full = await pixelsOf(fundPicture(scene, 'full'), true);
  const order = await pixelsOf(fundPicture(scene, 'order'), false);
  const count = WIDTH * HEIGHT;
  const firstOf = new Uint32Array(LEVELS + 1);
  for (let i = 0; i < count; i += 1) firstOf[order[i * 4]! + 1]! += 1;
  for (let level = 0; level < LEVELS; level += 1) firstOf[level + 1]! += firstOf[level]!;
  const next = firstOf.slice();
  const points = new Uint32Array(count);
  for (let i = 0; i < count; i += 1) {
    const level = order[i * 4]!;
    points[next[level]!] = i;
    next[level]! += 1;
  }
  return { start, full, firstOf, points };
}

const kept = new Map<GoalScene, Promise<Mixture>>();

export function mixtureOf(scene: GoalScene) {
  let mixture = kept.get(scene);
  if (!mixture) {
    mixture = load(scene);
    kept.set(scene, mixture);
    mixture.catch(() => kept.delete(scene));
  }
  return mixture;
}

interface Look {
  dark: boolean;
  rice: boolean;
}

const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

// Paints the levels from..to as they are when `share` (0 to 1) of the target is there
export function paint(image: ImageData, { start, full, firstOf, points }: Mixture, share: number, { dark, rice }: Look, from = 0, to = LAST) {
  const target = image.data;
  const reached = share * (REACH + EDGE) - EDGE / 2;
  const ripe = rice ? Math.max(0, (share - RIPE_FROM) / (1 - RIPE_FROM)) : 0;
  const light = dark ? NIGHT : DAY;
  for (let level = Math.max(0, from); level <= Math.min(LAST, to); level += 1) {
    const sky = level === LAST;
    const changed = sky ? 1 : between((reached - level) / EDGE + 0.5, 0, 1);
    for (let place = firstOf[level]!; place < firstOf[level + 1]!; place += 1) {
      const at = points[place]! * 4;
      for (let color = 0; color < 3; color += 1) {
        const grown = Math.min(255, full[at + color]! * (sky ? 1 : 1 + RIPE[color]! * ripe));
        target[at + color] = (start[at + color]! * (1 - changed) + grown * changed) * light[color]!;
      }
      target[at + 3] = 255;
    }
  }
}

// The same for a step from one share to another: only the levels in between, and all of them while the rice turns yellow
export function paintStep(image: ImageData, mixture: Mixture, before: number, share: number, look: Look) {
  if (look.rice && Math.max(before, share) > RIPE_FROM) return paint(image, mixture, share, look, 0, LAST - 1);
  const span = REACH + EDGE;
  return paint(image, mixture, share, look, Math.floor(Math.min(before, share) * span) - EDGE * 2, Math.ceil(Math.max(before, share) * span) + EDGE);
}
