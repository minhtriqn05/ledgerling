import { describe, expect, it } from 'vitest';
import { amountSteps, countSteps } from './axisSteps.ts';

describe('amountSteps', () => {
  it('has round steps that cover the biggest amount', () => {
    expect(amountSteps(22_000_000)).toEqual([0, 6_000_000, 12_000_000, 18_000_000, 24_000_000]);
    expect(amountSteps(1_000)).toEqual([0, 250, 500, 750, 1_000]);
    for (const max of [7, 990, 45_000, 2_050_000, 999_000_000_000]) {
      const steps = amountSteps(max);
      expect(steps.at(-1)).toBeGreaterThanOrEqual(max);
      expect(steps.length).toBeLessThanOrEqual(5);
    }
  });

  it('still has an axis for a month without spending', () => {
    expect(amountSteps(0)).toEqual([0, 1]);
    expect(amountSteps(-500_000)).toEqual([0, 1]);
  });
});

describe('countSteps', () => {
  it('uses whole steps, also for a tiny maximum', () => {
    expect(countSteps(0)).toEqual([0, 1, 2, 3, 4]);
    expect(countSteps(3)).toEqual([0, 1, 2, 3, 4]);
  });

  it('rounds the step to 1, 2, 5 or 10 times a power of ten and covers the maximum', () => {
    expect(countSteps(10)).toEqual([0, 5, 10]);
    expect(countSteps(230)).toEqual([0, 100, 200, 300]);
    for (const max of [7, 13, 99, 1234]) {
      const steps = countSteps(max);
      expect(steps.at(-1)).toBeGreaterThanOrEqual(max);
      expect(steps.every(Number.isInteger)).toBe(true);
    }
  });
});
