import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

// The unit tests run with prefers-reduced-motion, so here each test says itself how much may move
const motion = vi.hoisted(() => ({ reduced: false }));
vi.mock('motion/react', () => ({ useReducedMotion: () => motion.reduced }));

const MONTHS = [{ month: '2026-12', expense: 5000 }];

let useChartAnimation;

// The list of the charts that were seen lives as long as the app is open: every test opens it anew
beforeEach(async () => {
  motion.reduced = false;
  vi.resetModules();
  ({ useChartAnimation } = await import('./chartParts.js'));
});

const draw = (name, data) => renderHook((props) => useChartAnimation(props.name, props.data), { initialProps: { name, data } });
const moves = (chart) => chart.result.current.isAnimationActive;

describe('useChartAnimation', () => {
  it('lets a chart grow in the first time it is seen, also while it is drawn again', () => {
    const chart = draw('months', MONTHS);
    expect(moves(chart)).toBe(true);

    chart.rerender({ name: 'months', data: MONTHS });
    expect(moves(chart)).toBe(true);
  });

  it('shows a chart at once when somebody comes back to its page', () => {
    draw('months', MONTHS).unmount();

    expect(moves(draw('months', MONTHS))).toBe(false);
  });

  it('moves a chart that was there before only when its numbers change', () => {
    draw('months', MONTHS).unmount();
    const chart = draw('months', MONTHS);

    chart.rerender({ name: 'months', data: [{ month: '2026-12', expense: 9000 }] });
    expect(moves(chart)).toBe(true);
  });

  it('counts every chart for itself', () => {
    draw('months', MONTHS).unmount();

    expect(moves(draw('donut', MONTHS))).toBe(true);
  });

  it('never moves for somebody who wants less motion', () => {
    motion.reduced = true;
    const chart = draw('months', MONTHS);
    expect(moves(chart)).toBe(false);

    chart.rerender({ name: 'months', data: [] });
    expect(moves(chart)).toBe(false);
  });
});
