import { describe, expect, it } from 'vitest';
import { makeQuality } from './quality.ts';

// Shows a number of frames that take the same time, and returns what was said about them
const frames = (quality, ms, count, isScrolling) => Array.from({ length: count }, () => quality.frameTook(ms, isScrolling)).filter(Boolean);
const widthOf = (quality) => quality.sizeFor(1000, 1000)[0];

describe('makeQuality', () => {
  it('leaves a device alone that keeps up', () => {
    const quality = makeQuality();
    expect(frames(quality, 16, 1000)).toEqual([]);
    expect(widthOf(quality)).toBe(1000);
  });

  it('draws fewer pixels when the frames are slow', () => {
    const quality = makeQuality();
    expect(frames(quality, 40, 70)).toEqual(['changed']);
    expect(widthOf(quality)).toBe(800);
  });

  it('aims at 60 frames a second: 45 are not enough', () => {
    expect(frames(makeQuality(), 22, 70)).toEqual(['changed']);
    expect(frames(makeQuality(), 17.5, 1000)).toEqual([]);
  });

  it('keeps the size while somebody scrolls, and changes it when the page rests', () => {
    const quality = makeQuality();
    expect(frames(quality, 40, 500, true)).toEqual([]);
    expect(widthOf(quality)).toBe(1000);
    expect(frames(quality, 40, 1)).toEqual(['changed']);
    expect(widthOf(quality)).toBe(800);
  });

  it('gets the sharp picture back when fewer pixels do not help: the screen shows only 30 frames a second', () => {
    const quality = makeQuality();
    expect(frames(quality, 33, 1000)).toEqual(['changed', 'changed', 'changed']);
    expect(widthOf(quality)).toBe(1000);
  });

  it('gives up when the smallest picture is still far too slow', () => {
    expect(frames(makeQuality(), 80, 1000).slice(0, 5)).toEqual(['changed', 'changed', 'changed', 'changed', 'give up']);
  });

  it('does not count a pause as a slow frame', () => {
    expect(frames(makeQuality(), 5000, 200)).toEqual([]);
  });

  it('never draws more pixels than a common graphics chip can do', () => {
    const [width, height] = makeQuality().sizeFor(2560, 1440, 2);
    expect(width * height).toBeLessThanOrEqual(1.76e6);
    expect(width / height).toBeCloseTo(16 / 9, 2);
  });
});
