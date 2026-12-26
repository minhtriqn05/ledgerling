import { requestFinished, requestStarted } from './requestTracker.ts';

// The code of a page or of its dialogs is a file of its own, and its download has one of two reasons:
// - needed(load): somebody opened it and waits. The bar at the top of the page says so, and when the download fails the
//   page is loaded again (codeReload.ts).
// - inAdvance(load): it may be needed next. When that fails nothing happens: it is asked for again once it is needed.
type Load<Code> = () => Promise<Code>;

let waiting = 0;
export const isCodeNeeded = () => waiting > 0;

const downloaded = new Map<unknown, unknown>(); // load -> its code
async function download<Code>(load: Load<Code>) {
  const code = await load();
  downloaded.set(load, code);
  return code;
}

async function downloadNow<Code>(load: Load<Code>) {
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
const atOnce = <Code>(code: Code) => ({ then: (show: (code: Code) => void) => show(code) }) as Promise<Code>;

export const needed = <Code>(load: Load<Code>) => (): Promise<Code> => (downloaded.has(load) ? atOnce(downloaded.get(load) as Code) : downloadNow(load));

export const inAdvance = (load: Load<unknown>) => download(load).catch(() => {});
