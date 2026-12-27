import { isCodeNeeded } from './codeLoading.ts';
import { reloadWhenFree } from './leaving.ts';

// The code of a page is downloaded the first time the page opens (App.tsx). When that download fails (no network yet,
// or a new deploy replaced the files of the open version), the error screen shows; the page is then loaded again by
// itself: at once when the network is there (once a minute at most, so a real error cannot loop), else when it comes back.
// A download in advance may fail without a word: nobody has opened that page yet.
const RELOAD_KEY = 'ledgerling.reloadedForCode';
const RELOAD_PAUSE = 60000;

// Going to another address breaks off the downloads of the page that is left, and Firefox reports them as failed.
// Loading that page again at this moment would cancel the navigation: the person would stay on the page they are leaving.
const LEAVING_TIME = 10000;

// Returns a function that stops listening.
export function reloadWhenCodeFails(win: Window = window, reload = reloadWhenFree, isNeeded = isCodeNeeded) {
  let leavingAt = -Infinity;
  let timer: ReturnType<typeof setTimeout>;

  function handleLeaving() {
    leavingAt = Date.now();
  }

  function handleFailure() {
    if (!win.navigator.onLine) {
      win.addEventListener('online', () => reload(), { once: true });
      return;
    }
    const leavingFor = Date.now() - leavingAt;
    if (leavingFor < LEAVING_TIME) {
      // Still here after that time: the navigation was cancelled, so this page does need its code
      clearTimeout(timer);
      timer = setTimeout(handleFailure, LEAVING_TIME - leavingFor);
      return;
    }
    try {
      const last = Number(win.sessionStorage.getItem(RELOAD_KEY));
      if (Date.now() - last < RELOAD_PAUSE) return;
      win.sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    } catch {
      return; // without a storage nothing would stop a loop
    }
    reload();
  }

  function handleError() {
    if (isNeeded()) handleFailure();
  }

  win.addEventListener('beforeunload', handleLeaving);
  win.addEventListener('vite:preloadError', handleError);
  return () => {
    clearTimeout(timer);
    win.removeEventListener('beforeunload', handleLeaving);
    win.removeEventListener('vite:preloadError', handleError);
  };
}
