import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reloadWhenCodeFails } from './codeReload.ts';

const codeFails = () => window.dispatchEvent(new Event('vite:preloadError'));
const leavePage = () => window.dispatchEvent(new Event('beforeunload'));
let isNeeded = true; // somebody opened the page the code is for

describe('reloadWhenCodeFails', () => {
  let reload;
  let stop;

  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-12-25T10:00:00+07:00') });
    sessionStorage.clear();
    reload = vi.fn();
    isNeeded = true;
    stop = reloadWhenCodeFails(window, reload, () => isNeeded);
  });

  afterEach(() => {
    stop();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('loads the page again at once, but only once a minute', () => {
    codeFails();
    expect(reload).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(59000);
    codeFails();
    expect(reload).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1000);
    codeFails();
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('does nothing when the download was only made in advance', () => {
    isNeeded = false;
    codeFails();
    expect(reload).not.toHaveBeenCalled();
  });

  it('waits for the network when there is none', () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    codeFails();
    expect(reload).not.toHaveBeenCalled();

    window.dispatchEvent(new Event('online'));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('does not hold back a person who is going to another address', () => {
    leavePage();
    codeFails(); // the downloads of the page that is left are broken off
    vi.advanceTimersByTime(9000);
    expect(reload).not.toHaveBeenCalled();
  });

  it('loads the page again after all when the person stayed on it', () => {
    leavePage();
    codeFails();
    codeFails();
    vi.advanceTimersByTime(10000);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('does nothing when it cannot remember the last time, so a real error never loops', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('no storage');
    });
    codeFails();
    expect(reload).not.toHaveBeenCalled();
  });

  it('can be stopped', () => {
    stop();
    codeFails();
    expect(reload).not.toHaveBeenCalled();
  });
});
