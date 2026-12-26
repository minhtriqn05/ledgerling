import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const prefersStill = vi.hoisted(() => ({ value: false }));
vi.mock('motion/react', () => ({ useReducedMotion: () => prefersStill.value, domAnimation: { renderer: 'the code that moves things' } }));

// The code is downloaded once and then stays, so every test starts with modules of its own
async function freshModules() {
  vi.resetModules();
  const { getMotionFeatures, loadMotion } = await import('./motionCode.js');
  const { useStill } = await import('./useStill.js');
  return { getMotionFeatures, loadMotion, isStill: () => renderHook(() => useStill()).result.current };
}

beforeEach(() => {
  prefersStill.value = false;
  vi.doUnmock('./motionFeatures.js');
});

describe('useStill', () => {
  it('keeps everything still until the code that moves things is here', async () => {
    const { getMotionFeatures, loadMotion, isStill } = await freshModules();
    expect(isStill()).toBe(true);
    expect(getMotionFeatures()).toBeNull();

    expect(await loadMotion()).toEqual({ renderer: 'the code that moves things' });
    expect(isStill()).toBe(false);
    expect(getMotionFeatures()).toEqual({ renderer: 'the code that moves things' });
  });

  it('stays still for a person who prefers that', async () => {
    const { loadMotion, isStill } = await freshModules();
    await loadMotion();
    prefersStill.value = true;
    expect(isStill()).toBe(true);
  });

  it('stays still when the download fails, without an error', async () => {
    vi.doMock('./motionFeatures.js', () => {
      throw new Error('no network');
    });
    const { getMotionFeatures, loadMotion, isStill } = await freshModules();
    expect(await loadMotion()).toEqual({});
    expect(getMotionFeatures()).toBeNull();
    expect(isStill()).toBe(true);
  });
});
