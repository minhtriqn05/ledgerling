import { describe, expect, it } from 'vitest';
import { MONTH } from './example.ts';
import { DAYS, MONTH_TOTAL, TOP, UP_TO, bandPath, totalUpTo } from './fieldShapes.ts';

const room = { width: 1000, height: 400, left: 100, window: 1200 };
const pointsOf = (path) => path.slice(1, -1).split('L').map((point) => point.split(' ').map(Number));

describe('the chart of the landing page', () => {
  it('adds up: the last day of each category is its total, and a day never has less than the one before it', () => {
    MONTH.forEach(({ total }, band) => {
      expect(UP_TO[band]).toHaveLength(DAYS);
      expect(UP_TO[band].at(-1)).toBe(total);
      expect(UP_TO[band]).toEqual([...UP_TO[band]].sort((a, b) => a - b));
    });
    expect(totalUpTo(DAYS - 1)).toBe(MONTH_TOTAL);
    expect(MONTH_TOTAL).toBeLessThan(TOP);
  });

  it('ends exactly where the axis has the numbers', () => {
    const upper = pointsOf(bandPath(MONTH.length - 1, 1, room)).slice(0, 91);
    const [x, y] = upper.at(-1);
    expect(x).toBeCloseTo((30.5 / 31) * 1000, 0);
    expect(y).toBeCloseTo(400 * (1 - MONTH_TOTAL / TOP), 0);
    // The lowest band stands on the zero line
    const lower = pointsOf(bandPath(0, 1, room)).slice(91);
    for (const [, low] of lower) expect(low).toBe(400);
  });

  it('starts as terraces as wide as the window', () => {
    const points = pointsOf(bandPath(2, 0, room)).map(([x]) => x);
    expect(Math.min(...points)).toBeLessThanOrEqual(-room.left);
    expect(Math.max(...points)).toBeGreaterThanOrEqual(room.window - room.left);
  });

  it('has no hole between two bands, at any moment', () => {
    for (const at of [0, 0.5, 1]) {
      const upperOfFirst = pointsOf(bandPath(0, at, room)).slice(0, 91);
      const lowerOfSecond = pointsOf(bandPath(1, at, room)).slice(91).reverse();
      expect(lowerOfSecond).toEqual(upperOfFirst);
    }
  });
});
