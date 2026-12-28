import { MONTH } from './example.ts';
import { between, clamp, ease } from './film/timeline.ts';

// The numbers and the shapes of the scene where the edges of the terraces straighten into a stacked chart (Fields.tsx). `at` goes
// from 0, the fields, to 1, the data.

export const DAYS = 31;
export const TOP = 6_000_000; // the highest line of the axis
const POINTS = 91; // of each edge
const RENT_DAY = 2; // the third of the month

// Soft hills without a random number, so every visitor sees the same month
const waves = (x: number, seed: number) =>
  Math.sin(x * 1.7 + seed * 2.1) * 0.5 + Math.sin(x * 3.1 + seed * 4.7) * 0.3 + Math.sin(x * 5.3 + seed) * 0.2;

function spentOn(day: number, band: number) {
  if (MONTH[band]!.category === 'Home') return day === RENT_DAY ? 1 : 0;
  return Math.max(0, 0.55 + waves(day * 1.9, band * 3) + (day % 7 > 4 ? 0.5 : 0));
}

// What each category has cost up to each day of the month, in whole thousands. The last day is exactly its total.
export const UP_TO = MONTH.map(({ total }, band) => {
  let sum = 0;
  const sums = Array.from({ length: DAYS }, (_, day) => (sum += spentOn(day, band)));
  return sums.map((value) => Math.round(((value / sum) * total) / 1000) * 1000);
});

export const MONTH_TOTAL = MONTH.reduce((sum, { total }) => sum + total, 0);
export const totalUpTo = (day: number) => UP_TO.reduce((sum, band) => sum + band[day]!, 0);

// The room the chart is drawn in, and how the window lies around it: the terraces are as wide as the window
export interface Room {
  width: number;
  height: number;
  left: number;
  window: number;
}

const PLACES = Array.from({ length: POINTS }, (_, index) => index / (POINTS - 1));

// A place on the upper edge of a band (-1: the ground) as a field
function inTheField(band: number, along: number, { height, left, window }: Room) {
  const high = (band + 1) / MONTH.length;
  const bumps = band < 0 ? 0 : (0.055 * waves(along * 3.1 + high * 1.3, 2) + 0.03 * waves(along * 6.2, band * 1.7)) * (1 - 0.35 * high);
  return {
    x: -left + between(-0.04, 1.04, along) * window,
    y: height * (1.02 - 0.5 * high + bumps - 0.12 * Math.abs(along - 0.46) ** 1.6 * high),
  };
}

// The same place in the chart
function inTheChart(band: number, along: number, { width, height }: Room) {
  const day = along * (DAYS - 1);
  const [before, after] = [Math.floor(day), Math.min(DAYS - 1, Math.floor(day) + 1)];
  let sum = 0;
  for (let below = 0; below <= band; below += 1) sum += between(UP_TO[below]![before]!, UP_TO[below]![after]!, day - before);
  // Each point stands in the middle of the place its day has on the axis (components/Chart/Plot.tsx)
  return { x: ((day + 0.5) / DAYS) * width, y: height * (1 - sum / TOP) };
}

// The outlines of the bands in a room, from the lowest to the highest. Both ends of the way of every point are worked out here, once;
// what comes back only mixes them, so it is quick enough for every frame of a scroll.
export function bandsIn(room: Room) {
  // One edge more than bands: the ground is the first
  const edges = [-1, ...MONTH.keys()].map((band) => ({
    high: (band + 1) / MONTH.length,
    points: PLACES.map((along) => [inTheField(band, along, room), inTheChart(band, along, room)] as const),
  }));

  return (at: number) => {
    const across = ease(0, 1, at);
    const drawn = edges.map(({ high, points }) => {
      // The upper bands settle a little later than the lower ones
      const up = ease(0, 1, clamp(at * 1.35 - high * 0.35));
      return points.map(([field, data]) => `${between(field.x, data.x, across).toFixed(1)} ${between(field.y, data.y, up).toFixed(1)}`);
    });
    // Along the upper edge of a band, and back along the one of the band below
    return MONTH.map((_, band) => `M${[...drawn[band + 1]!, ...[...drawn[band]!].reverse()].join('L')}Z`);
  };
}
