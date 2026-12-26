import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

// The unit tests run with prefers-reduced-motion, so here each test says itself how much may move
const motion = vi.hoisted(() => ({ still: false }));
vi.mock('../Motion/useStill.ts', () => ({ useStill: () => motion.still }));

let useGrowsIn;

// The list of the charts that were seen lives as long as the app is open: every test opens it anew
beforeEach(async () => {
  motion.still = false;
  vi.resetModules();
  ({ useGrowsIn } = await import('./useGrowsIn.ts'));
});
const draw = (name) => renderHook(() => useGrowsIn(name));

describe('useGrowsIn', () => {
  it('lets a chart grow in the first time it is seen, also while it is drawn again', () => {
    const chart = draw('months');
    expect(chart.result.current).toBe(true);
    chart.rerender();
    expect(chart.result.current).toBe(true);
  });

  it('shows a chart at once when somebody comes back to its page, and counts every chart for itself', () => {
    draw('months').unmount();
    expect(draw('months').result.current).toBe(false);
    expect(draw('donut').result.current).toBe(true);
  });

  it('never moves for somebody who wants less motion', () => {
    motion.still = true;
    expect(draw('months').result.current).toBe(false);
  });
});
