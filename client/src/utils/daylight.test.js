import { describe, expect, it } from 'vitest';
import { daylight } from './daylight.ts';

// The hour in Vietnam is seven ahead of UTC
const at = (hour) => new Date(Date.UTC(2026, 11, 26, hour - 7));

describe('daylight', () => {
  it.each([
    [0, 'night'],
    [4, 'night'],
    [5, 'dawn'],
    [10, 'dawn'],
    [11, 'noon'],
    [15, 'noon'],
    [16, 'dusk'],
    [17, 'dusk'],
    [18, 'night'],
    [23, 'night'],
  ])('at %i o’clock in Vietnam it is %s', (hour, light) => {
    expect(daylight(at(hour))).toBe(light);
  });
});
