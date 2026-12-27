import { QueryClient, notifyManager } from '@tanstack/react-query';

// The answers of the API that the app keeps: a page that was open before shows its numbers at once, and asks again only
// when they may be out of date. The hook useAnswer hands this client to the library, so no provider has to wrap a page;
// the tests empty it after each one (src/test/setup.ts).

// While the live connection is up the app hears of every change of the person's own data (changes.ts), so an answer stays good.
// This is the safety net, and what keeps the Admin pages fresh: nobody announces the changes of other people.
const GOOD_WHILE_LIVE_MS = 10 * 60 * 1000;
// Without the connection nobody tells: a page asks again when it opens, unless it was open a moment ago.
export const GOOD_ALONE_MS = 30 * 1000;
// How long an answer that no page shows is kept, here and on the device (storage.ts)
export const KEEP_MS = 7 * 24 * 60 * 60 * 1000;

let live = false;
export const isLive = () => live;
export function setLive(value: boolean) {
  live = value;
}

// A page hears of a new answer in the same moment, not a timer later: a saved row is there in the frame in which its form goes
notifyManager.setScheduler(queueMicrotask);

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: () => (live ? GOOD_WHILE_LIVE_MS : GOOD_ALONE_MS),
      gcTime: KEEP_MS,
      // A request that fails says so on the page, with a "Try again" button
      retry: false,
      // Offline a request fails at once and the page keeps what it has, instead of waiting for the network
      networkMode: 'always',
    },
  },
});
