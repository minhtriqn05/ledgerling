import { describe, expect, it, vi } from 'vitest';
import { inAdvance, isCodeNeeded, needed } from './codeLoading.js';
import { getActiveRequests } from './requestTracker.js';

const CODE = { default: 'Page' };

describe('needed', () => {
  it('counts as something somebody waits for, until the code is there', async () => {
    let arrive;
    const load = vi.fn(() => new Promise((resolve) => (arrive = resolve)));
    const code = needed(load)();
    expect(isCodeNeeded()).toBe(true);
    expect(getActiveRequests()).toBe(1);

    arrive(CODE);
    expect(await code).toBe(CODE);
    expect(isCodeNeeded()).toBe(false);
    expect(getActiveRequests()).toBe(0);
  });

  it('passes a failed download on, and downloads again the next time', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('no network')).mockResolvedValueOnce(CODE);
    await expect(needed(load)()).rejects.toThrow('no network');
    expect(isCodeNeeded()).toBe(false);
    expect(await needed(load)()).toBe(CODE);
  });

  it('hands over at once what was downloaded in advance: nobody sees a loading screen for it', async () => {
    const load = vi.fn().mockResolvedValue(CODE);
    await inAdvance(load);

    let shown = null;
    needed(load)().then((code) => (shown = code));
    expect(shown).toBe(CODE); // in the same moment, not in the next one like a promise
    expect(load).toHaveBeenCalledTimes(1);
  });
});

describe('inAdvance', () => {
  it('is not something somebody waits for, and may fail', async () => {
    const load = vi.fn(async () => {
      expect(isCodeNeeded()).toBe(false);
      throw new Error('no network');
    });
    await expect(inAdvance(load)).resolves.toBeUndefined();
    expect(getActiveRequests()).toBe(0);
  });
});
