import { describe, expect, it } from 'vitest';
import { MONTH } from './example.ts';
import { DAYS, MONTH_TOTAL, TOP, UP_TO, bandsIn, totalUpTo } from './fieldShapes.ts';

const room = { width: 1000, height: 400, left: 100, window: 1200 };
const outlines = bandsIn(room);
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
    const upper = pointsOf(outlines(1).at(-1)).slice(0, 91);
    const [x, y] = upper.at(-1);
    expect(x).toBeCloseTo((30.5 / 31) * 1000, 0);
    expect(y).toBeCloseTo(400 * (1 - MONTH_TOTAL / TOP), 0);
    // The lowest band stands on the zero line
    const lower = pointsOf(outlines(1)[0]).slice(91);
    for (const [, low] of lower) expect(low).toBe(400);
  });

  it('starts as terraces as wide as the window', () => {
    const points = pointsOf(outlines(0)[2]).map(([x]) => x);
    expect(Math.min(...points)).toBeLessThanOrEqual(-room.left);
    expect(Math.max(...points)).toBeGreaterThanOrEqual(room.window - room.left);
  });

  it('has no hole between two bands, at any moment', () => {
    for (const at of [0, 0.5, 1]) {
      const upperOfFirst = pointsOf(outlines(at)[0]).slice(0, 91);
      const lowerOfSecond = pointsOf(outlines(at)[1]).slice(91).reverse();
      expect(lowerOfSecond).toEqual(upperOfFirst);
    }
  });
});
