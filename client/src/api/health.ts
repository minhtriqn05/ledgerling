import { call } from './call.ts';

// The free server sleeps after 15 quiet minutes and then needs up to a minute to start. The pages where somebody signs in
// call this when they open, so it is awake by the time of the click. Whether it answers does not matter here.
export function wakeServer() {
  return call('GET /health').catch(() => {});
}
