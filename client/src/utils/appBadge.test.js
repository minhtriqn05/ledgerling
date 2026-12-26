import { afterEach, describe, expect, it, vi } from 'vitest';
import { showBadge } from './appBadge.ts';

afterEach(() => {
  delete navigator.setAppBadge;
  delete navigator.clearAppBadge;
});

describe('showBadge', () => {
  it('puts the number on the icon, and takes it away at 0', () => {
    navigator.setAppBadge = vi.fn().mockResolvedValue(undefined);
    navigator.clearAppBadge = vi.fn().mockResolvedValue(undefined);
    showBadge(3);
    expect(navigator.setAppBadge).toHaveBeenCalledWith(3);
    showBadge(0);
    expect(navigator.clearAppBadge).toHaveBeenCalledOnce();
    expect(navigator.setAppBadge).toHaveBeenCalledOnce();
  });

  it('is quiet in a browser without it, or when it is refused', async () => {
    expect(() => showBadge(3)).not.toThrow();
    navigator.setAppBadge = vi.fn().mockRejectedValue(new Error('NotAllowedError'));
    showBadge(3);
    await Promise.resolve();
  });
});
