import { describe, expect, it } from 'vitest';
import { areaPath, linePath, ringSlices } from './chartPaths.ts';

const numbersOf = (d) => d.match(/-?\d+(\.\d+)?/g).map(Number);

describe('linePath', () => {
  it('goes through every point', () => {
    const d = linePath([{ x: 0, y: 100 }, { x: 50, y: 20 }, { x: 100, y: 60 }]);
    expect(d).toMatch(/^M0 100C/);
    expect(d).toContain(' 50 20C');
    expect(d).toMatch(/ 100 60$/);
  });

  it('never leaves the heights of the two points around it, so no day looks below zero', () => {
    const points = [100, 100, 5, 100, 100, 40, 38, 100].map((y, index) => ({ x: index * 10, y }));
    const curves = linePath(points).split('C').slice(1).map((curve) => curve.split(' ').map(Number));
    curves.forEach(([, y1, , y2], index) => {
      const [low, high] = [points[index].y, points[index + 1].y].sort((a, b) => a - b);
      for (const y of [y1, y2]) {
        expect(y).toBeGreaterThanOrEqual(low);
        expect(y).toBeLessThanOrEqual(high);
      }
    });
  });

  it('has nothing to draw without a point, and a dot of a line with one', () => {
    expect(linePath([])).toBe('');
    expect(areaPath([])).toBe('');
    expect(linePath([{ x: 3, y: 4 }])).toBe('M3 4');
  });

  it('closes the area on the ground of the chart', () => {
    expect(areaPath([{ x: 0, y: 50 }, { x: 100, y: 50 }])).toMatch(/L100 100L0 100Z$/);
  });
});

describe('ringSlices', () => {
  it('has one slice for each value, all inside the ring', () => {
    const slices = ringSlices([600, 300, 100, 1]);
    expect(slices).toHaveLength(4);
    for (const { d } of slices) expect(numbersOf(d).every((number) => number >= 0 && number <= 100)).toBe(true);
  });

  it('gives a tiny slice smaller corners, so it does not grow over its neighbours', () => {
    const [big, tiny] = ringSlices([10000, 1]);
    expect(big.corner).toBe(4.5);
    expect(tiny.corner).toBeLessThan(0.1);
  });

  it('says which way around a slice of more than half of the ring goes', () => {
    const [big, small] = ringSlices([90, 10]);
    expect(big.d).toMatch(/A45.5 45.5 0 1 1/);
    expect(small.d).toMatch(/A45.5 45.5 0 0 1/);
  });

  it('draws one value alone as a whole ring', () => {
    const [ring, ...rest] = ringSlices([42]);
    expect(rest).toEqual([]);
    expect(ring.d.match(/M/g)).toHaveLength(2);
  });
});
