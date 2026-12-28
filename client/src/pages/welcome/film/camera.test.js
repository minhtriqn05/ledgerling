import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeCamera, makePointer, makeScroll } from './camera.ts';

// The reader moves on by `speed` pixels in every millisecond. Returns how far behind the film is in the end
function behindAfter(frame, speed = 2) {
  const scroll = makeScroll(0);
  let behind = 0;
  for (let at = frame; at <= 1200; at += frame) behind = at * speed - scroll.step(at * speed, frame);
  return behind;
}

describe('makeScroll', () => {
  it('follows about 120 ms behind, on every screen', () => {
    for (const frame of [1000 / 120, 1000 / 60, 1000 / 30]) {
      const late = behindAfter(frame) / 2;
      expect(late).toBeGreaterThan(100);
      expect(late).toBeLessThan(135);
    }
  });

  it('is as far after the same time, however many frames there were', () => {
    const [quick, slow] = [makeScroll(0), makeScroll(0)];
    for (let frame = 0; frame < 20; frame += 1) quick.step(300, 5);
    expect(quick.step(300, 0)).toBeCloseTo(slow.step(300, 100), 5);
  });

  it('goes straight to where a jump leads', () => {
    expect(makeScroll(0).step(window.innerHeight * 3, 16)).toBe(window.innerHeight * 3);
  });

  it('comes to rest exactly where the page is', () => {
    const scroll = makeScroll(0);
    scroll.step(200, 16);
    expect(scroll.isResting()).toBe(false);
    for (let frame = 0; frame < 120; frame += 1) scroll.step(200, 16);
    expect(scroll.isResting()).toBe(true);
    expect(scroll.step(200, 16)).toBe(200);
  });
});

describe('makePointer', () => {
  it('is as far after the same time, however many frames there were', () => {
    const [quick, slow] = [makePointer(), makePointer()];
    quick.move(1, 0);
    slow.move(1, 0);
    for (let frame = 0; frame < 9; frame += 1) quick.step(10);
    const [x, y] = quick.step(10);
    expect(slow.step(100)[0]).toBeCloseTo(x, 5);
    expect(y).toBeCloseTo(x, 5);
  });
});

describe('makeCamera', () => {
  const HIGH = 1000;
  // Each scene is three windows high, and they stand under each other
  const scenes = Object.fromEntries(
    ['night', 'mist', 'paper', 'closing'].map((name, index) => {
      const scene = document.createElement('section');
      scene.getBoundingClientRect = vi.fn(() => ({ top: index * 3 * HIGH - window.scrollY, left: 0, width: 1400, height: 3 * HIGH }));
      return [name, scene];
    })
  );
  const leaving = new AbortController();
  const has = () => true;
  let camera;
  const lookAt = (scrollY, ms = 16) => {
    vi.stubGlobal('scrollY', scrollY);
    return camera.look(0, ms, [0, 0], has);
  };

  beforeEach(() => {
    vi.stubGlobal('innerHeight', HIGH);
    vi.stubGlobal('scrollY', 0);
    camera = makeCamera(scenes, leaving.signal);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('measures the scenes once, not in every frame', () => {
    const { calls } = scenes.night.getBoundingClientRect.mock;
    const before = calls.length;
    for (let frame = 0; frame < 50; frame += 1) lookAt(frame * 20);
    expect(calls).toHaveLength(before);
    window.dispatchEvent(new Event('resize'));
    expect(calls).toHaveLength(before + 1);
  });

  it('goes through the coin a moment behind the scroll', () => {
    const zoomAtStart = lookAt(0).zoom;
    const soon = lookAt(900, 50).zoom;
    const later = lookAt(900, 1000).zoom;
    expect(soon).toBeGreaterThan(zoomAtStart);
    expect(later).toBeGreaterThan(soon);
  });

  it('draws nothing under the bright sheet, and has caught up when that has gone', () => {
    expect(lookAt(6 * HIGH + 10)).toBeNull();
    expect(camera.isResting()).toBe(true);
    expect(lookAt(8 * HIGH + 10)).toMatchObject({ from: 'dusk' });
  });

  it('knows when the pointer is over the mist', () => {
    expect(camera.isInMist()).toBe(false);
    lookAt(3 * HIGH);
    expect(camera.isInMist()).toBe(true);
    lookAt(6 * HIGH);
    expect(camera.isInMist()).toBe(false);
  });
});
