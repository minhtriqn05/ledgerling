import { describe, expect, it } from 'vitest';
import { coinPlace, ease, lookAt } from './timeline.ts';

const moment = (changes) => ({
  night: 0,
  mist: 0,
  closing: 0,
  time: 0,
  sinceMist: 0,
  pointer: [0, 0],
  wide: 1.6,
  has: () => true,
  ...changes,
});

describe('the film of the landing page', () => {
  it('begins where the picture below it shows the coin, so nothing jumps', () => {
    for (const wide of [1.6, 0.46]) {
      const look = lookAt(moment({ wide }), false);
      const { x, y, far } = coinPlace(wide);
      expect(look.coinFar).toBeCloseTo(far);
      expect((look.coin[0] * 2.747) / far).toBeCloseTo(x);
      expect((look.coin[1] * 2.747) / far).toBeCloseTo(y);
      expect(look.white).toBe(0);
    }
  });

  it('goes through the hole of the coin into the light', () => {
    const [half, end] = [lookAt(moment({ night: 0.4 }), false), lookAt(moment({ night: 0.999 }), false)];
    expect(half.coinFar).toBeLessThan(coinPlace(1.6).far);
    expect(end.coinFar).toBeLessThan(0); // behind the eye
    expect(end.white).toBeCloseTo(1, 2);
  });

  it('starts the morning in mist, which goes with the scroll or by itself', () => {
    const morning = (changes) => lookAt(moment({ night: 1, ...changes }), false);
    expect(morning().fog).toBeCloseTo(1);
    expect(morning({ mist: 0.3 }).fog).toBe(0);
    expect(morning({ sinceMist: 5 }).fog).toBe(0);
    expect(morning()).toMatchObject({ from: 'dawn', to: 'noon', coinShown: 0 });
  });

  it('shows the night as long as a picture is not there yet', () => {
    const only = { has: () => false };
    expect(lookAt(moment({ night: 1, ...only }), false)).toMatchObject({ from: 'night', to: 'night' });
    expect(lookAt(moment({ night: 1, ...only }), true)).toMatchObject({ from: 'night', to: 'night' });
  });

  it('brings the four parts of the coin together at the end', () => {
    const closing = (at) => lookAt(moment({ night: 1, closing: at }), true);
    expect(closing(0).open).toBeCloseTo(1.5);
    expect(closing(0.5).open).toBeLessThan(closing(0.3).open);
    expect(closing(1)).toMatchObject({ open: 0, coinShown: 1, mix: 1 });
  });

  it('eases slowly in and out, and never leaves 0 to 1', () => {
    expect([ease(2, 4, 1), ease(2, 4, 3), ease(2, 4, 9)]).toEqual([0, 0.5, 1]);
  });
});
