import { requestFinished, requestStarted } from './requestTracker.js';

// The code of a page or of its dialogs is a file of its own, and its download has one of two reasons:
// - needed(load): somebody opened it and waits. The bar at the top of the page says so, and when the download fails the
//   page is loaded again (codeReload.js).
// - inAdvance(load): it may be needed next. When that fails nothing happens: it is asked for again once it is needed.
let waiting = 0;
export const isCodeNeeded = () => waiting > 0;

const downloaded = new Map(); // load -> its code
async function download(load) {
  const code = await load();
  downloaded.set(load, code);
  return code;
}

async function downloadNow(load) {
  waiting += 1;
  requestStarted();
  try {
    return await download(load);
  } finally {
    waiting -= 1;
    requestFinished();
  }
}

// Code that is there already is handed over at once. A promise would be a moment late for React's lazy(), which then draws
// the loading screen first and keeps the page back for 300 ms.
const atOnce = (code) => ({ then: (show) => show(code) });

export const needed = (load) => () => (downloaded.has(load) ? atOnce(downloaded.get(load)) : downloadNow(load));

export const inAdvance = (load) => download(load).catch(() => {});
